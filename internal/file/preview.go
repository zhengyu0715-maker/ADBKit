package file

import (
	"ADBKit/internal/core"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/binary"
	"fmt"
	"image"
	"image/color"
	_ "image/gif"
	"image/jpeg"
	"image/png"
	"os"
	"path"
	"strings"
	"sync"
	"time"
)

// Image preview (v3.6.0): the Files page shows thumbnails and a preview
// dialog. The backend pulls the file to a temp file (v3.6.1: the original
// `adb exec-out cat` path failed on the user's machine for every image,
// thumbnails and preview alike, while pull — the sync protocol, no shell
// quoting — is the same path Export to PC already proves), decodes it,
// applies EXIF orientation, pre-scales to the requested bound and returns
// a base64 data URL (same pattern as app icons). Thumbnails are therefore
// small payloads, never the multi-MB original re-sent per row; results are
// cached in memory so scrolling back is instant. HEIC/HEIF cannot be
// decoded by Go stdlib or WebView2, so they return a clear unsupported
// error the UI surfaces instead of a blank preview.

const (
	previewMaxBytes   = 32 << 20 // refuse absurd originals
	previewCacheLimit = 240
)

var previewCache = struct {
	sync.Mutex
	items map[string]string
	order []string
}{items: map[string]string{}}

func previewCacheGet(key string) (string, bool) {
	previewCache.Lock()
	defer previewCache.Unlock()
	v, ok := previewCache.items[key]
	return v, ok
}

func previewCachePut(key, value string) {
	previewCache.Lock()
	defer previewCache.Unlock()
	if _, exists := previewCache.items[key]; !exists {
		previewCache.order = append(previewCache.order, key)
	}
	previewCache.items[key] = value
	for len(previewCache.order) > previewCacheLimit {
		delete(previewCache.items, previewCache.order[0])
		previewCache.order = previewCache.order[1:]
	}
}

// ImagePreviewKind classifies a file name for preview support:
// "image" (decodable here), "svg" (served as-is for <img> only),
// "heic" (known but unsupported), "" (not an image).
func ImagePreviewKind(name string) string {
	ext := strings.ToLower(strings.TrimPrefix(path.Ext(name), "."))
	switch ext {
	case "jpg", "jpeg", "png", "gif", "webp", "bmp", "ico":
		return "image"
	case "svg":
		return "svg"
	case "heic", "heif", "avif":
		return "heic"
	}
	return ""
}

// ReadImagePreview returns a data URL for the image at remotePath,
// pre-scaled so neither side exceeds maxDim (<=0 means 1600). Aspect
// ratio is preserved; the image is never cropped or stretched.
func (s *Service) ReadImagePreview(ctx context.Context, remotePath string, maxDim int) (string, error) {
	if maxDim <= 0 {
		maxDim = 1600
	}
	if maxDim > 4096 {
		maxDim = 4096
	}
	kind := ImagePreviewKind(remotePath)
	if kind == "" {
		return "", core.NewOperationError("image_preview", "Not an image file", remotePath, false)
	}
	if kind == "heic" {
		return "", core.NewOperationError("image_preview", "HEIC preview is not supported yet", "Export the file to your computer to view it.", false)
	}
	normalizedPath, err := normalizeRemotePath(remotePath)
	if err != nil {
		return "", err
	}
	cacheKey := fmt.Sprintf("%s|%d", normalizedPath, maxDim)
	if cached, ok := previewCacheGet(cacheKey); ok {
		return cached, nil
	}
	serial, err := s.requireActiveSerial(ctx)
	if err != nil {
		return "", err
	}
	data, err := s.pullImageBytes(ctx, serial, normalizedPath)
	if err != nil {
		return "", err
	}
	if len(data) == 0 {
		return "", core.NewOperationError("image_preview", "Image file is empty", normalizedPath, false)
	}
	if len(data) > previewMaxBytes {
		return "", core.NewOperationError("image_preview", "Image is too large to preview", fmt.Sprintf("%d bytes", len(data)), false)
	}
	dataURL, err := renderPreviewDataURL(data, kind, maxDim)
	if err != nil {
		return "", core.NewOperationError("image_preview", "Could not decode image", err.Error(), false)
	}
	previewCachePut(cacheKey, dataURL)
	return dataURL, nil
}

// pullImageBytes fetches the remote image via `adb pull` into a temp
// file and returns its bytes. Deliberately not Service.PullFile: that
// registers the shared transfer-cancel func and emits progress, which
// concurrent thumbnail loads would clobber. Same sync protocol, none of
// the transfer bookkeeping.
func (s *Service) pullImageBytes(ctx context.Context, serial, normalizedPath string) ([]byte, error) {
	tmp, err := os.CreateTemp("", "adbkit-preview-*"+path.Ext(normalizedPath))
	if err != nil {
		return nil, core.NewOperationError("image_preview", "Failed to read image", err.Error(), true)
	}
	tmpPath := tmp.Name()
	tmp.Close()
	defer os.Remove(tmpPath)

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"-s", serial, "pull", normalizedPath, tmpPath},
		Timeout: 60 * time.Second,
	})
	// RunCommand returns both result and err on non-zero exit; the stderr
	// detail lives in result, so check it before the bare err.
	if result != nil && result.ExitCode != 0 {
		detail := strings.TrimSpace(result.Stderr)
		if detail == "" {
			detail = strings.TrimSpace(result.Stdout)
		}
		if detail == "" {
			detail = fmt.Sprintf("adb pull exited with code %d", result.ExitCode)
		}
		return nil, core.NewOperationError("image_preview", "Failed to read image", detail, true)
	}
	if err != nil {
		return nil, core.NewOperationError("image_preview", "Failed to read image", err.Error(), true)
	}
	if info, err := os.Stat(tmpPath); err == nil && info.Size() > previewMaxBytes {
		return nil, core.NewOperationError("image_preview", "Image is too large to preview", fmt.Sprintf("%d bytes", info.Size()), false)
	}
	data, err := os.ReadFile(tmpPath)
	if err != nil {
		return nil, core.NewOperationError("image_preview", "Failed to read image", err.Error(), true)
	}
	return data, nil
}

func renderPreviewDataURL(data []byte, kind string, maxDim int) (string, error) {
	if kind == "svg" {
		return "data:image/svg+xml;base64," + base64.StdEncoding.EncodeToString(data), nil
	}
	img, format, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		// webp/bmp/ico and exotic JPEG/PNG/GIF variants Go stdlib rejects:
		// Chromium can display them. Serve the original bytes (bounded, so
		// a thumbnail row never ships a huge original); the UI bounds them
		// with CSS contain so they still cannot overflow.
		ext := sniffImageMIME(data)
		if ext != "" && len(data) <= 8<<20 {
			return "data:" + ext + ";base64," + base64.StdEncoding.EncodeToString(data), nil
		}
		return "", err
	}
	if format == "jpeg" {
		if orientation := exifOrientation(data); orientation > 1 {
			img = applyOrientation(img, orientation)
		}
	}
	img = scaleToFit(img, maxDim)
	var buf bytes.Buffer
	// PNG keeps transparency (screenshots, icons); JPEG for photos is far
	// smaller. GIF first frame re-encodes as PNG to keep alpha.
	if format == "jpeg" {
		err = jpeg.Encode(&buf, img, &jpeg.Options{Quality: 85})
		if err != nil {
			return "", err
		}
		return "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(buf.Bytes()), nil
	}
	if err := png.Encode(&buf, img); err != nil {
		return "", err
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(buf.Bytes()), nil
}

func sniffImageMIME(data []byte) string {
	switch {
	case len(data) > 12 && string(data[0:4]) == "RIFF" && string(data[8:12]) == "WEBP":
		return "image/webp"
	case len(data) > 2 && data[0] == 'B' && data[1] == 'M':
		return "image/bmp"
	case len(data) > 4 && data[0] == 0 && data[1] == 0 && data[2] == 1 && data[3] == 0:
		return "image/x-icon"
	case len(data) > 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF:
		return "image/jpeg"
	case len(data) > 8 && string(data[1:4]) == "PNG":
		return "image/png"
	case len(data) > 6 && (string(data[:6]) == "GIF87a" || string(data[:6]) == "GIF89a"):
		return "image/gif"
	}
	return ""
}

// scaleToFit shrinks img so both sides fit maxDim, preserving aspect.
// Images already inside the bound are returned untouched (never upscale).
func scaleToFit(img image.Image, maxDim int) image.Image {
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	if w <= maxDim && h <= maxDim {
		return img
	}
	scale := float64(maxDim) / float64(max(w, h))
	nw := max(1, int(float64(w)*scale+0.5))
	nh := max(1, int(float64(h)*scale+0.5))
	dst := image.NewRGBA(image.Rect(0, 0, nw, nh))
	// Bilinear sampling: thumbnails stay smooth without x/image.
	for y := 0; y < nh; y++ {
		sy := (float64(y)+0.5)/scale - 0.5
		y0 := int(sy)
		fy := sy - float64(y0)
		if y0 < 0 {
			y0, fy = 0, 0
		}
		if y0 > h-2 {
			y0, fy = max(0, h-2), 1
			if h == 1 {
				y0, fy = 0, 0
			}
		}
		for x := 0; x < nw; x++ {
			sx := (float64(x)+0.5)/scale - 0.5
			x0 := int(sx)
			fx := sx - float64(x0)
			if x0 < 0 {
				x0, fx = 0, 0
			}
			if x0 > w-2 {
				x0, fx = max(0, w-2), 1
				if w == 1 {
					x0, fx = 0, 0
				}
			}
			x1, y1 := min(x0+1, w-1), min(y0+1, h-1)
			c00 := rgbaAt(img, b.Min.X+x0, b.Min.Y+y0)
			c10 := rgbaAt(img, b.Min.X+x1, b.Min.Y+y0)
			c01 := rgbaAt(img, b.Min.X+x0, b.Min.Y+y1)
			c11 := rgbaAt(img, b.Min.X+x1, b.Min.Y+y1)
			dst.SetRGBA(x, y, color.RGBA{
				R: bilinear(c00.R, c10.R, c01.R, c11.R, fx, fy),
				G: bilinear(c00.G, c10.G, c01.G, c11.G, fx, fy),
				B: bilinear(c00.B, c10.B, c01.B, c11.B, fx, fy),
				A: bilinear(c00.A, c10.A, c01.A, c11.A, fx, fy),
			})
		}
	}
	return dst
}

func rgbaAt(img image.Image, x, y int) color.RGBA {
	return color.RGBAModel.Convert(img.At(x, y)).(color.RGBA)
}

func bilinear(c00, c10, c01, c11 uint8, fx, fy float64) uint8 {
	top := float64(c00)*(1-fx) + float64(c10)*fx
	bottom := float64(c01)*(1-fx) + float64(c11)*fx
	return uint8(top*(1-fy) + bottom*fy + 0.5)
}

// exifOrientation reads the EXIF Orientation tag (0x0112) from JPEG APP1.
// Returns 1 when absent or unparsable.
func exifOrientation(data []byte) int {
	if len(data) < 4 || data[0] != 0xFF || data[1] != 0xD8 {
		return 1
	}
	rest := data[2:]
	for len(rest) >= 4 {
		if rest[0] != 0xFF {
			return 1
		}
		marker := rest[1]
		size := int(binary.BigEndian.Uint16(rest[2:4]))
		if size < 2 || len(rest) < 2+size {
			return 1
		}
		segment := rest[4 : 2+size]
		if marker == 0xE1 && len(segment) > 6 && string(segment[:6]) == "Exif\x00\x00" {
			return parseExifOrientation(segment[6:])
		}
		if marker == 0xDA { // start of scan
			return 1
		}
		rest = rest[2+size:]
	}
	return 1
}

func parseExifOrientation(tiff []byte) int {
	if len(tiff) < 8 {
		return 1
	}
	var order binary.ByteOrder = binary.LittleEndian
	if string(tiff[:2]) == "MM" {
		order = binary.BigEndian
	} else if string(tiff[:2]) != "II" {
		return 1
	}
	ifdOffset := int(order.Uint32(tiff[4:8]))
	if ifdOffset+2 > len(tiff) {
		return 1
	}
	count := int(order.Uint16(tiff[ifdOffset : ifdOffset+2]))
	for i := 0; i < count; i++ {
		entry := ifdOffset + 2 + i*12
		if entry+12 > len(tiff) {
			return 1
		}
		if order.Uint16(tiff[entry:entry+2]) == 0x0112 {
			v := int(order.Uint16(tiff[entry+8 : entry+10]))
			if v >= 1 && v <= 8 {
				return v
			}
			return 1
		}
	}
	return 1
}

// applyOrientation returns img transformed per EXIF orientation 2..8.
func applyOrientation(img image.Image, orientation int) image.Image {
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	swap := orientation >= 5
	nw, nh := w, h
	if swap {
		nw, nh = h, w
	}
	dst := image.NewRGBA(image.Rect(0, 0, nw, nh))
	for y := 0; y < nh; y++ {
		for x := 0; x < nw; x++ {
			var sx, sy int
			switch orientation {
			case 2: // flip horizontal
				sx, sy = w-1-x, y
			case 3: // rotate 180
				sx, sy = w-1-x, h-1-y
			case 4: // flip vertical
				sx, sy = x, h-1-y
			case 5: // transpose
				sx, sy = y, x
			case 6: // rotate 90 CW
				sx, sy = y, h-1-x
			case 7: // transverse
				sx, sy = w-1-y, h-1-x
			case 8: // rotate 90 CCW
				sx, sy = w-1-y, x
			default:
				sx, sy = x, y
			}
			dst.Set(x, y, img.At(b.Min.X+sx, b.Min.Y+sy))
		}
	}
	return dst
}


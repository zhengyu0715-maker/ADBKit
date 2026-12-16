package file

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"strings"
	"testing"
)

func TestImagePreviewKind(t *testing.T) {
	cases := map[string]string{
		"a.jpg": "image", "b.PNG": "image", "c.webp": "image",
		"d.svg": "svg", "e.heic": "heic", "f.txt": "", "g": "",
	}
	for name, want := range cases {
		if got := ImagePreviewKind(name); got != want {
			t.Errorf("ImagePreviewKind(%q) = %q, want %q", name, got, want)
		}
	}
}

func TestRenderPreviewScalesContain(t *testing.T) {
	img := image.NewRGBA(image.Rect(0, 0, 800, 400))
	for y := 0; y < 400; y++ {
		for x := 0; x < 800; x++ {
			img.Set(x, y, color.RGBA{200, 30, 30, 255})
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	url, err := renderPreviewDataURL(buf.Bytes(), "image", 96)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(url, "data:image/png;base64,"))
	if err != nil {
		t.Fatal(err)
	}
	out, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	if got := out.Bounds(); got.Dx() != 96 || got.Dy() != 48 {
		t.Errorf("scaled bounds = %v, want 96x48 (aspect preserved)", got)
	}
}

func TestExifOrientation6Rotates(t *testing.T) {
	// Minimal JPEG with EXIF orientation 6 on a 4x2 image -> 2x4 out.
	img := image.NewRGBA(image.Rect(0, 0, 4, 2))
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, img, nil); err != nil {
		t.Fatal(err)
	}
	data := buf.Bytes()
	// Build APP1 Exif segment: II, IFD0 with one entry tag 0x0112 = 6.
	exif := []byte("Exif\x00\x00II*\x00\x08\x00\x00\x00\x01\x00\x12\x01\x03\x00\x01\x00\x00\x00\x06\x00\x00\x00\x00\x00\x00\x00")
	segLen := len(exif) + 2
	segment := append([]byte{0xFF, 0xE1, byte(segLen >> 8), byte(segLen)}, exif...)
	withExif := append(append([]byte{}, data[:2]...), append(segment, data[2:]...)...)
	if got := exifOrientation(withExif); got != 6 {
		t.Fatalf("exifOrientation = %d, want 6", got)
	}
	url, err := renderPreviewDataURL(withExif, "image", 1600)
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := base64.StdEncoding.DecodeString(strings.TrimPrefix(url, "data:image/jpeg;base64,"))
	out, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	if got := out.Bounds(); got.Dx() != 2 || got.Dy() != 4 {
		t.Errorf("rotated bounds = %v, want 2x4", got)
	}
}

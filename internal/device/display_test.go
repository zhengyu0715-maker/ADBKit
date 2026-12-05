package device

import (
	"ADBKit/internal/core"
	"context"
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestParseRefreshRateHz_MRefreshRate(t *testing.T) {
	output := "DisplayDeviceInfo{\"Built-in Screen\": uniqueId=\"local:4630946745034792449\", 1080 x 2400, modeId 1, defaultModeId 1, supportedModes [{id=1, width=1080, height=2400, fps=90.0}, {id=2, width=1080, height=2400, fps=60.0}], colorMode 0, supportedColorModes [0, 1, 2], mRefreshRate=90.000004}"
	if hz := ParseRefreshRateHz(output); hz != 90.000004 {
		t.Fatalf("ParseRefreshRateHz = %v; want 90.000004", hz)
	}
}

func TestParseRefreshRateHz_RenderFrameRate(t *testing.T) {
	output := "mRenderFrameRate: renderFrameRate 120.00001\nsome other line"
	if hz := ParseRefreshRateHz(output); hz != 120.00001 {
		t.Fatalf("ParseRefreshRateHz = %v; want 120.00001", hz)
	}
}

func TestParseRefreshRateHz_DefaultMode(t *testing.T) {
	output := "mSupportedModesByDisplay: 0 -> [{id=1, width=1080, height=2400, fps=144.0}, {id=2, width=1080, height=2400, fps=90.0}]\nmDefaultModeByDisplay: 0 -> {id=2, width=1080, height=2400, fps=90.0}"
	if hz := ParseRefreshRateHz(output); hz != 90.0 {
		t.Fatalf("ParseRefreshRateHz = %v; want 90.0 (default mode, not first supported)", hz)
	}
}

func TestParseRefreshRateHz_Unknown(t *testing.T) {
	if hz := ParseRefreshRateHz("no rates here"); hz != 0 {
		t.Fatalf("ParseRefreshRateHz = %v; want 0", hz)
	}
	if hz := ParseRefreshRateHz(""); hz != 0 {
		t.Fatalf("ParseRefreshRateHz(\"\") = %v; want 0", hz)
	}
}

func TestParseSurfaceFlingerRefreshRateHz(t *testing.T) {
	output := "Display 0 (HWC display 0):\n  refresh-rate: 120.000000\n  VSYNC period: 8333333\n"
	if hz := ParseSurfaceFlingerRefreshRateHz(output); hz != 120.0 {
		t.Fatalf("ParseSurfaceFlingerRefreshRateHz = %v; want 120", hz)
	}
}

func TestParseSurfaceFlingerRefreshRateHz_Implausible(t *testing.T) {
	if hz := ParseSurfaceFlingerRefreshRateHz("refresh-rate: 0.000000\n"); hz != 0 {
		t.Fatalf("zero rate = %v; want 0", hz)
	}
	if hz := ParseSurfaceFlingerRefreshRateHz("refresh-rate: 9999.0\n"); hz != 0 {
		t.Fatalf("huge rate = %v; want 0", hz)
	}
	// An implausible line is skipped in favour of a later plausible one.
	output := "refresh-rate: 0.000000\nrefresh-rate: 90.000000\n"
	if hz := ParseSurfaceFlingerRefreshRateHz(output); hz != 90.0 {
		t.Fatalf("skip implausible = %v; want 90", hz)
	}
	if hz := ParseSurfaceFlingerRefreshRateHz(""); hz != 0 {
		t.Fatalf("ParseSurfaceFlingerRefreshRateHz(\"\") = %v; want 0", hz)
	}
}

func TestParseResolution(t *testing.T) {
	if got := ParseResolution("Physical size: 1080x2400\n"); got != "1080x2400" {
		t.Fatalf("ParseResolution = %q; want 1080x2400", got)
	}
	if got := ParseResolution("Physical size: 1080x2400\nOverride size: 720x1600\n"); got != "720x1600" {
		t.Fatalf("ParseResolution with override = %q; want 720x1600", got)
	}
	if got := ParseResolution(""); got != "" {
		t.Fatalf("ParseResolution(\"\") = %q; want empty", got)
	}
}

func TestParseScreenState(t *testing.T) {
	if got := ParseScreenState("mWakefulness=Awake\nmScreenOn=true\n"); got != "on" {
		t.Fatalf("ParseScreenState = %q; want on", got)
	}
	if got := ParseScreenState("mWakefulness=Asleep\n"); got != "off" {
		t.Fatalf("ParseScreenState = %q; want off", got)
	}
	if got := ParseScreenState("mScreenOn=false\n"); got != "off" {
		t.Fatalf("ParseScreenState = %q; want off", got)
	}
	if got := ParseScreenState(""); got != "" {
		t.Fatalf("ParseScreenState(\"\") = %q; want empty", got)
	}
}

func newDisplayService(t *testing.T, adbPath string) *DisplayService {
	t.Helper()
	return NewDisplayService("", func() core.BinaryPaths {
		return core.BinaryPaths{Adb: adbPath}
	})
}

func TestParseVivoColorMode(t *testing.T) {
	if value, ok := ParseVivoColorMode("2\n"); !ok || value != 2 {
		t.Fatalf("ParseVivoColorMode(2) = %d, %v; want 2, true", value, ok)
	}
	if value, ok := ParseVivoColorMode("0"); !ok || value != 0 {
		t.Fatalf("ParseVivoColorMode(0) = %d, %v; want 0, true", value, ok)
	}
	if _, ok := ParseVivoColorMode("null\n"); ok {
		t.Fatal("ParseVivoColorMode(null) ok = true; want false")
	}
	if _, ok := ParseVivoColorMode(""); ok {
		t.Fatal("ParseVivoColorMode(\"\") ok = true; want false")
	}
	if _, ok := ParseVivoColorMode("5\n"); ok {
		t.Fatal("ParseVivoColorMode(5) ok = true; want false (out of range)")
	}
}

func TestColorModeLabel(t *testing.T) {
	if got := ColorModeLabel(0); got != "Natural" {
		t.Fatalf("ColorModeLabel(0) = %q; want Natural", got)
	}
	if got := ColorModeLabel(1); got != "Professional" {
		t.Fatalf("ColorModeLabel(1) = %q; want Professional", got)
	}
	if got := ColorModeLabel(2); got != "Vivid" {
		t.Fatalf("ColorModeLabel(2) = %q; want Vivid", got)
	}
	if got := ColorModeLabel(3); got != "" {
		t.Fatalf("ColorModeLabel(3) = %q; want empty", got)
	}
	if got := ColorModeLabel(-1); got != "" {
		t.Fatalf("ColorModeLabel(-1) = %q; want empty", got)
	}
}

func TestSetColorMode_InvalidMode(t *testing.T) {
	svc := newDisplayService(t, "adb")
	for _, mode := range []string{"", "vivid", "3", "-1"} {
		if _, err := svc.SetColorMode(context.Background(), "serial", mode); err == nil {
			t.Fatalf("expected error for mode %q", mode)
		}
	}
}

func TestSetColorMode_RunsVivoServiceCall(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	logPath := filepath.Join(dir, "calls.log")
	script := "#!/bin/sh\necho \"$@\" >> \"" + logPath + "\"\necho \"Result: Parcel(00000000 00000001 '........')\"\n"
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newDisplayService(t, adbPath)
	message, err := svc.SetColorMode(context.Background(), "serial", "2")
	if err != nil {
		t.Fatalf("SetColorMode failed: %v", err)
	}
	if message != "Color mode set to Vivid" {
		t.Fatalf("message = %q; want %q", message, "Color mode set to Vivid")
	}

	log, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatalf("read call log: %v", err)
	}
	want := "-s serial shell service call vivo_color_manager_service 7 i32 2\n"
	if string(log) != want {
		t.Fatalf("calls = %q; want %q", string(log), want)
	}
}

func TestSetRefreshRateOverlay_RunsSurfaceFlinger(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	logPath := filepath.Join(dir, "calls.log")
	script := "#!/bin/sh\necho \"$@\" >> \"" + logPath + "\"\necho \"Result: Parcel(00000000 '....')\"\n"
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newDisplayService(t, adbPath)
	if _, err := svc.SetRefreshRateOverlay(context.Background(), "serial", true); err != nil {
		t.Fatalf("SetRefreshRateOverlay(show) failed: %v", err)
	}
	if _, err := svc.SetRefreshRateOverlay(context.Background(), "serial", false); err != nil {
		t.Fatalf("SetRefreshRateOverlay(hide) failed: %v", err)
	}

	log, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatalf("read call log: %v", err)
	}
	want := "-s serial shell service call SurfaceFlinger 1034 i32 1\n-s serial shell service call SurfaceFlinger 1034 i32 0\n"
	if string(log) != want {
		t.Fatalf("calls = %q; want %q", string(log), want)
	}
}

func TestToggleScreenPower_SendsKeyevent26(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	logPath := filepath.Join(dir, "calls.log")
	script := "#!/bin/sh\necho \"$@\" >> \"" + logPath + "\"\n"
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newDisplayService(t, adbPath)
	message, err := svc.ToggleScreenPower(context.Background(), "serial")
	if err != nil {
		t.Fatalf("ToggleScreenPower failed: %v", err)
	}
	if message != "Power key sent" {
		t.Fatalf("message = %q; want %q", message, "Power key sent")
	}

	log, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatalf("read call log: %v", err)
	}
	want := "-s serial shell input keyevent 26\n"
	if string(log) != want {
		t.Fatalf("calls = %q; want %q", string(log), want)
	}
}

func TestGetDisplayStatus_ParsesCombinedOutput(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	script := `#!/bin/sh
cat <<'EOF'
DisplayDeviceInfo{"Built-in Screen": mRefreshRate=120.00001}
---WM---
Physical size: 1080x2400
---POWER---
mWakefulness=Awake
EOF
`
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newDisplayService(t, adbPath)
	status, err := svc.GetDisplayStatus(context.Background(), "serial")
	if err != nil {
		t.Fatalf("GetDisplayStatus failed: %v", err)
	}
	if status.RefreshRateHz != 120.00001 {
		t.Errorf("RefreshRateHz = %v; want 120.00001", status.RefreshRateHz)
	}
	if status.Resolution != "1080x2400" {
		t.Errorf("Resolution = %q; want 1080x2400", status.Resolution)
	}
	if status.ScreenState != "on" {
		t.Errorf("ScreenState = %q; want on", status.ScreenState)
	}
	if status.ColorMode != "" || status.ColorModeValue != -1 {
		t.Errorf("ColorMode = %q/%d; want empty/-1 (no color section)", status.ColorMode, status.ColorModeValue)
	}
}

func TestGetDisplayStatus_ParsesColorMode(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	script := `#!/bin/sh
cat <<'EOF'
refresh-rate: 120.000000
---DISPLAY---
DisplayDeviceInfo{"Built-in Screen": mRefreshRate=120.00001}
---WM---
Physical size: 1080x2400
---POWER---
mWakefulness=Awake
---COLOR---
2
EOF
`
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newDisplayService(t, adbPath)
	status, err := svc.GetDisplayStatus(context.Background(), "serial")
	if err != nil {
		t.Fatalf("GetDisplayStatus failed: %v", err)
	}
	if status.ColorMode != "Vivid" || status.ColorModeValue != 2 {
		t.Errorf("ColorMode = %q/%d; want Vivid/2", status.ColorMode, status.ColorModeValue)
	}
	if status.ScreenState != "on" {
		t.Errorf("ScreenState = %q; want on (color section must not leak into power)", status.ScreenState)
	}
}

func TestGetDisplayStatus_PrefersSurfaceFlingerRefreshRate(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	script := `#!/bin/sh
cat <<'EOF'
refresh-rate: 90.000000
---DISPLAY---
DisplayDeviceInfo{"Built-in Screen": mRefreshRate=120.00001}
---WM---
Physical size: 1080x2400
---POWER---
mWakefulness=Awake
EOF
`
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newDisplayService(t, adbPath)
	status, err := svc.GetDisplayStatus(context.Background(), "serial")
	if err != nil {
		t.Fatalf("GetDisplayStatus failed: %v", err)
	}
	if status.RefreshRateHz != 90.0 {
		t.Errorf("RefreshRateHz = %v; want 90 (SurfaceFlinger wins over mRefreshRate)", status.RefreshRateHz)
	}
	if status.Resolution != "1080x2400" {
		t.Errorf("Resolution = %q; want 1080x2400", status.Resolution)
	}
	if status.ScreenState != "on" {
		t.Errorf("ScreenState = %q; want on", status.ScreenState)
	}
}

func TestGetDisplayStatus_FallsBackWhenSurfaceFlingerImplausible(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	script := `#!/bin/sh
cat <<'EOF'
refresh-rate: 0.000000
---DISPLAY---
DisplayDeviceInfo{"Built-in Screen": mRefreshRate=60.0}
---WM---
Physical size: 1080x2400
---POWER---
mWakefulness=Awake
EOF
`
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newDisplayService(t, adbPath)
	status, err := svc.GetDisplayStatus(context.Background(), "serial")
	if err != nil {
		t.Fatalf("GetDisplayStatus failed: %v", err)
	}
	if status.RefreshRateHz != 60.0 {
		t.Errorf("RefreshRateHz = %v; want 60 (fallback to mRefreshRate)", status.RefreshRateHz)
	}
}

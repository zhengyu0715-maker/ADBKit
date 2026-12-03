package device

import (
	"ADBKit/internal/core"
	"context"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// DisplayStatus carries the display-related readings shown in the status
// cards. Empty/zero fields mean "unknown" — the UI renders them as "—".
type DisplayStatus struct {
	Serial              string  `json:"serial"`
	RefreshRateHz       float64 `json:"refreshRateHz"`
	Resolution          string  `json:"resolution"`
	ScreenState         string  `json:"screenState"` // "on" | "off" | ""
	ColorMode           string  `json:"colorMode"`
	ColorModeConfigured bool    `json:"colorModeConfigured"`
}

// DisplayService reads display state (refresh rate, resolution, screen
// state, color mode) and drives the SurfaceFlinger refresh-rate overlay.
//
// The color mode (standard / vivid / natural) is a vendor setting with no
// AOSP-wide key, so its read/set shell commands are user-configured and
// may be empty ("not configured yet"). The set command may contain the
// placeholder {mode}.
type DisplayService struct {
	dataDir          string
	getBinPath       func() core.BinaryPaths
	getColorCommands func() (readCmd string, setCmd string)
}

func NewDisplayService(dataDir string, getBinPath func() core.BinaryPaths, getColorCommands func() (string, string)) *DisplayService {
	if getColorCommands == nil {
		getColorCommands = func() (string, string) { return "", "" }
	}
	return &DisplayService{dataDir: dataDir, getBinPath: getBinPath, getColorCommands: getColorCommands}
}

// GetDisplayStatus runs one combined shell call (SurfaceFlinger and
// display dumps grepped on the device to keep the payload small, wm size,
// power state) and parses each section fault-tolerantly: a section that
// fails to parse yields an empty field instead of an error. The refresh
// rate comes from SurfaceFlinger's refresh-rate line first, with the
// dumpsys display candidates as fallbacks.
func (s *DisplayService) GetDisplayStatus(ctx context.Context, serial string) (DisplayStatus, error) {
	trimmedSerial := strings.TrimSpace(serial)
	if trimmedSerial == "" {
		return DisplayStatus{}, core.NewOperationError("get_display_status", "device serial is required", "serial must not be empty", false)
	}

	status := DisplayStatus{Serial: trimmedSerial}
	readCmd, setCmd := s.getColorCommands()
	status.ColorModeConfigured = strings.TrimSpace(readCmd) != "" || strings.TrimSpace(setCmd) != ""

	cmd := "dumpsys SurfaceFlinger | grep refresh-rate; echo '---DISPLAY---'; dumpsys display | grep -iE 'mRefreshRate|renderFrameRate|mDefaultMode|mActiveMode|fps='; echo '---WM---'; wm size; echo '---POWER---'; dumpsys power | grep -iE 'mWakefulness|mScreenOn'"

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"-s", trimmedSerial, "shell", cmd},
		Timeout: 15 * time.Second,
	})
	if err != nil {
		return DisplayStatus{}, core.NewOperationError("get_display_status", "failed to read display status", err.Error(), true)
	}

	sfOut, displayOut, wmOut, powerOut := splitDisplaySections(result.Stdout)
	status.RefreshRateHz = ParseSurfaceFlingerRefreshRateHz(sfOut)
	if status.RefreshRateHz == 0 {
		status.RefreshRateHz = ParseRefreshRateHz(displayOut)
	}
	status.Resolution = ParseResolution(wmOut)
	status.ScreenState = ParseScreenState(powerOut)

	if strings.TrimSpace(readCmd) != "" {
		if mode, err := s.runShellCommand(ctx, trimmedSerial, readCmd); err == nil {
			status.ColorMode = extractFirstOutputLine(mode)
		}
	}

	return status, nil
}

// SetColorMode runs the user-configured set command with {mode} replaced.
// It fails cleanly when no command has been configured yet.
func (s *DisplayService) SetColorMode(ctx context.Context, serial string, mode string) (string, error) {
	trimmedSerial := strings.TrimSpace(serial)
	trimmedMode := strings.TrimSpace(mode)
	if trimmedSerial == "" {
		return "", core.NewOperationError("set_color_mode", "device serial is required", "serial must not be empty", false)
	}
	if trimmedMode == "" {
		return "", core.NewOperationError("set_color_mode", "color mode is required", "mode must not be empty", false)
	}

	_, setCmd := s.getColorCommands()
	setCmd = strings.TrimSpace(setCmd)
	if setCmd == "" {
		return "", core.NewOperationError("set_color_mode", "color mode command is not configured", "fill in the color mode set command first", false)
	}

	command := strings.ReplaceAll(setCmd, "{mode}", trimmedMode)
	output, err := s.runShellCommand(ctx, trimmedSerial, command)
	if err != nil {
		return "", core.NewOperationError("set_color_mode", "failed to set color mode", err.Error(), true)
	}

	message := extractFirstOutputLine(output)
	if message == "" {
		message = "Color mode set to " + trimmedMode
	}
	return message, nil
}

// SetRefreshRateOverlay toggles the SurfaceFlinger refresh-rate overlay
// (transaction 1034: 1 = show, 0 = hide). This is the reliable path on
// devices where `settings put show_refresh_rate` is ignored.
func (s *DisplayService) SetRefreshRateOverlay(ctx context.Context, serial string, show bool) (string, error) {
	trimmedSerial := strings.TrimSpace(serial)
	if trimmedSerial == "" {
		return "", core.NewOperationError("set_refresh_rate_overlay", "device serial is required", "serial must not be empty", false)
	}

	value := "0"
	if show {
		value = "1"
	}

	_, err := s.runShellCommand(ctx, trimmedSerial, "service call SurfaceFlinger 1034 i32 "+value)
	if err != nil {
		return "", core.NewOperationError("set_refresh_rate_overlay", "failed to toggle refresh-rate overlay", err.Error(), true)
	}

	if show {
		return "Refresh-rate overlay shown", nil
	}
	return "Refresh-rate overlay hidden", nil
}

func (s *DisplayService) runShellCommand(ctx context.Context, serial string, command string) (string, error) {
	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"-s", serial, "shell", command},
		Timeout: 15 * time.Second,
	})
	if err != nil {
		return "", err
	}
	if result.ExitCode != 0 {
		detail := strings.TrimSpace(result.Stderr)
		if detail == "" {
			detail = strings.TrimSpace(result.Stdout)
		}
		if detail == "" {
			detail = "adb exited without output"
		}
		return "", core.NewOperationError("display_shell", "shell command failed", detail, true)
	}
	return result.Stdout, nil
}

func splitDisplaySections(output string) (surfaceFlinger string, display string, wm string, power string) {
	rest := output
	if parts := strings.SplitN(rest, "---DISPLAY---", 2); len(parts) == 2 {
		surfaceFlinger = parts[0]
		rest = parts[1]
	}
	parts := strings.Split(rest, "---WM---")
	if len(parts) < 2 {
		return surfaceFlinger, rest, "", ""
	}
	display = parts[0]
	restParts := strings.SplitN(parts[1], "---POWER---", 2)
	wm = restParts[0]
	if len(restParts) > 1 {
		power = restParts[1]
	}
	return surfaceFlinger, display, wm, power
}

var (
	surfaceFlingerRefreshRatePattern = regexp.MustCompile(`refresh-rate[^0-9]*([0-9]+(?:\.[0-9]+)?)`)
	mRefreshRatePattern              = regexp.MustCompile(`mRefreshRate=([0-9]+(?:\.[0-9]+)?)`)
	renderFrameRateRegexp            = regexp.MustCompile(`renderFrameRate[=:\s]+([0-9]+(?:\.[0-9]+)?)`)
	modeFpsPattern                   = regexp.MustCompile(`fps=([0-9]+(?:\.[0-9]+)?)`)
)

// plausibleRefreshRate reports whether hz could be a real display refresh
// rate.
func plausibleRefreshRate(hz float64) bool {
	return hz > 0 && hz <= 1000
}

// ParseSurfaceFlingerRefreshRateHz extracts the current refresh rate from
// `dumpsys SurfaceFlinger` output grepped to the refresh-rate line (e.g.
// "refresh-rate: 120.000000"). This is the primary source: it is the rate
// SurfaceFlinger is actually presenting at, verified on-device. The first
// plausible value wins; returns 0 when no line parses.
func ParseSurfaceFlingerRefreshRateHz(output string) float64 {
	for _, line := range strings.Split(output, "\n") {
		if !strings.Contains(line, "refresh-rate") {
			continue
		}
		match := surfaceFlingerRefreshRatePattern.FindStringSubmatch(line)
		if match == nil {
			continue
		}
		if hz, err := strconv.ParseFloat(match[1], 64); err == nil && plausibleRefreshRate(hz) {
			return hz
		}
	}
	return 0
}

// ParseRefreshRateHz extracts the current refresh rate from dumpsys
// display output; it is the fallback when the SurfaceFlinger reading is
// unavailable. Candidates, in order: mRefreshRate (classic
// DisplayDeviceInfo), renderFrameRate, then the fps of the default or
// active mode. Returns 0 when nothing matches.
func ParseRefreshRateHz(output string) float64 {
	if match := mRefreshRatePattern.FindStringSubmatch(output); match != nil {
		if hz, err := strconv.ParseFloat(match[1], 64); err == nil && plausibleRefreshRate(hz) {
			return hz
		}
	}
	if match := renderFrameRateRegexp.FindStringSubmatch(output); match != nil {
		if hz, err := strconv.ParseFloat(match[1], 64); err == nil && plausibleRefreshRate(hz) {
			return hz
		}
	}
	for _, line := range strings.Split(output, "\n") {
		if strings.Contains(line, "mDefaultMode") || strings.Contains(line, "mActiveMode") {
			if match := modeFpsPattern.FindStringSubmatch(line); match != nil {
				if hz, err := strconv.ParseFloat(match[1], 64); err == nil && plausibleRefreshRate(hz) {
					return hz
				}
			}
		}
	}
	return 0
}

var resolutionPattern = regexp.MustCompile(`(\d+)\s*x\s*(\d+)`)

// ParseResolution extracts the effective resolution from `wm size` output.
// An override size, when present, is what is actually in effect.
func ParseResolution(output string) string {
	var physical, override string
	for _, line := range strings.Split(output, "\n") {
		match := resolutionPattern.FindStringSubmatch(line)
		if match == nil {
			continue
		}
		size := match[1] + "x" + match[2]
		switch {
		case strings.Contains(line, "Override size"):
			override = size
		case strings.Contains(line, "Physical size"):
			physical = size
		}
	}
	if override != "" {
		return override
	}
	return physical
}

// ParseScreenState extracts the screen on/off state from dumpsys power
// output. Returns "on", "off", or "" when unknown.
func ParseScreenState(output string) string {
	for _, line := range strings.Split(output, "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "mScreenOn=") {
			if strings.HasPrefix(trimmed, "mScreenOn=true") {
				return "on"
			}
			return "off"
		}
	}
	for _, line := range strings.Split(output, "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "mWakefulness=") {
			if strings.HasPrefix(trimmed, "mWakefulness=Awake") {
				return "on"
			}
			return "off"
		}
	}
	return ""
}

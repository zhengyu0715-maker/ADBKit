package device

import (
	"ADBKit/internal/core"
	"context"
	"regexp"
	"strings"
	"time"
)

// RootStatus is the result of probing the device shell for root access.
// It backs the Root card in the Devices status area and is separate from
// the getprop-based RootStatus shown in Specifications.
type RootStatus struct {
	Serial string `json:"serial"`
	Rooted bool   `json:"rooted"`
	// Source says how root was confirmed: "shell" (adb shell id already
	// runs as uid 0), "su" (su -c id), or "" when not rooted.
	Source string `json:"source"`
}

var uidZeroPattern = regexp.MustCompile(`uid=0[( ]`)

// ParseIdRooted reports whether `id` command output shows uid 0 (root).
// The trailing "(" or space requirement keeps "uid=1000" from matching.
func ParseIdRooted(output string) bool {
	return uidZeroPattern.MatchString(output)
}

// GetRootStatus probes the device shell for root: `id` first (covers
// devices where adbd itself runs as root, e.g. after `adb vivoroot`),
// then `su -c id` for Magisk-style setups. It is meant to be called once
// per connection — root persists until disconnect — not from a polling
// loop.
func (s *Service) GetRootStatus(ctx context.Context, serial string) (RootStatus, error) {
	trimmedSerial := strings.TrimSpace(serial)
	if trimmedSerial == "" {
		return RootStatus{}, core.NewOperationError("get_root_status", "device serial is required", "serial must not be empty", false)
	}

	status := RootStatus{Serial: trimmedSerial}

	output, err := s.runShell(ctx, trimmedSerial, "id")
	if err != nil {
		return RootStatus{}, core.NewOperationError("get_root_status", "failed to probe root status", err.Error(), true)
	}
	if ParseIdRooted(output) {
		status.Rooted = true
		status.Source = "shell"
		return status, nil
	}

	// A missing su makes the shell exit non-zero with no uid output;
	// that simply means "not rooted via su", not a probe failure.
	if suOutput, err := s.runShell(ctx, trimmedSerial, "su -c id"); err == nil && ParseIdRooted(suOutput) {
		status.Rooted = true
		status.Source = "su"
	}
	return status, nil
}

// VivoRoot runs the Vivo-specific `adb vivoroot` host command, which
// restarts adbd as root on supported devices. The command's output
// (e.g. "already root") is returned for display.
func (s *Service) VivoRoot(ctx context.Context, serial string) (string, error) {
	trimmedSerial := strings.TrimSpace(serial)
	if trimmedSerial == "" {
		return "", core.NewOperationError("vivo_root", "device serial is required", "serial must not be empty", false)
	}

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"-s", trimmedSerial, "vivoroot"},
		Timeout: 30 * time.Second,
	})
	if err != nil {
		return "", core.NewOperationError("vivo_root", "failed to run adb vivoroot", err.Error(), true)
	}

	output := strings.TrimSpace(result.Stdout)
	if output == "" {
		output = strings.TrimSpace(result.Stderr)
	}
	if result.ExitCode != 0 {
		detail := output
		if detail == "" {
			detail = "adb vivoroot exited without output"
		}
		return "", core.NewOperationError("vivo_root", "adb vivoroot failed", detail, true)
	}
	if output == "" {
		output = "vivoroot executed"
	}
	return output, nil
}

// runShell runs one adb shell command and returns its stdout. A non-zero
// exit code is reported as an error carrying the shell's output.
func (s *Service) runShell(ctx context.Context, serial string, command string) (string, error) {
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
		return "", core.NewOperationError("device_shell", "shell command failed", detail, true)
	}
	return result.Stdout, nil
}

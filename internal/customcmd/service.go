package customcmd

import (
	"ADBKit/internal/core"
	"context"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const batCommandTimeout = 60 * time.Second

// Service resolves imported .bat files into grouped dispatch buttons and
// runs their adb commands against the currently selected device.
type Service struct {
	getBinPath func() core.BinaryPaths
}

func NewService(getBinPath func() core.BinaryPaths) *Service {
	return &Service{getBinPath: getBinPath}
}

// RunBat dispatches every adb command line in the .bat file at path to
// the given device, in order. Like a batch file, execution continues
// after a failing command; the overall result reports Success=false if
// any command exited non-zero.
func (s *Service) RunBat(ctx context.Context, serial string, path string) (BatRunResult, error) {
	trimmedSerial := strings.TrimSpace(serial)
	if trimmedSerial == "" {
		return BatRunResult{}, core.NewOperationError("run_bat_file", "device serial is required", "select a device first", false)
	}
	trimmedPath := strings.TrimSpace(path)
	if trimmedPath == "" {
		return BatRunResult{}, core.NewOperationError("run_bat_file", "file path is required", "path must not be empty", false)
	}

	content, err := os.ReadFile(trimmedPath)
	if err != nil {
		return BatRunResult{}, core.NewOperationError("run_bat_file", "failed to read .bat file", err.Error(), true)
	}

	commands := ParseBatCommands(string(content))
	name := strings.TrimSuffix(filepath.Base(trimmedPath), filepath.Ext(trimmedPath))
	runResult := BatRunResult{Name: name, Success: true, Results: []BatCommandResult{}}

	if len(commands) == 0 {
		return runResult, core.NewOperationError("run_bat_file", "no adb commands found in file", "only lines starting with adb are dispatched", false)
	}

	adb := s.getBinPath().Adb
	for _, commandLine := range commands {
		args, display := BuildAdbArgs(commandLine, trimmedSerial)
		if len(args) == 0 {
			continue
		}

		result, err := core.RunCommand(ctx, core.ExecRequest{
			Command: adb,
			Args:    args,
			Timeout: batCommandTimeout,
		})

		entry := BatCommandResult{Command: display}
		if err != nil && result == nil {
			entry.Stderr = err.Error()
			entry.ExitCode = -1
			runResult.Success = false
		} else if result != nil {
			entry.Stdout = strings.TrimSpace(result.Stdout)
			entry.Stderr = strings.TrimSpace(result.Stderr)
			entry.ExitCode = result.ExitCode
			if result.ExitCode != 0 {
				runResult.Success = false
			}
		}
		runResult.Results = append(runResult.Results, entry)
	}

	return runResult, nil
}

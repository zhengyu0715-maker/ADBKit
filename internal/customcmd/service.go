package customcmd

import (
	"ADBKit/internal/core"
	"context"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

const batCommandTimeout = 60 * time.Second

// Service lists .bat files from a user-chosen folder and dispatches their
// adb commands to the currently selected device.
type Service struct {
	getBinPath func() core.BinaryPaths
}

func NewService(getBinPath func() core.BinaryPaths) *Service {
	return &Service{getBinPath: getBinPath}
}

// ListBatFiles returns the .bat files in folder (top level only), sorted
// by name. Each entry's display name is the file name without extension.
func (s *Service) ListBatFiles(folder string) ([]BatEntry, error) {
	trimmedFolder := strings.TrimSpace(folder)
	if trimmedFolder == "" {
		return []BatEntry{}, core.NewOperationError("list_bat_files", "folder is required", "choose a folder first", false)
	}

	entries, err := os.ReadDir(trimmedFolder)
	if err != nil {
		return []BatEntry{}, core.NewOperationError("list_bat_files", "failed to read folder", err.Error(), true)
	}

	result := []BatEntry{}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		name := entry.Name()
		if !strings.HasSuffix(strings.ToLower(name), ".bat") {
			continue
		}
		fullPath := filepath.Join(trimmedFolder, name)
		count := 0
		if content, err := os.ReadFile(fullPath); err == nil {
			count = len(ParseBatCommands(string(content)))
		}
		result = append(result, BatEntry{
			Name:         strings.TrimSuffix(name, filepath.Ext(name)),
			Path:         fullPath,
			CommandCount: count,
		})
	}

	sort.Slice(result, func(i, j int) bool {
		return strings.ToLower(result[i].Name) < strings.ToLower(result[j].Name)
	})
	return result, nil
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

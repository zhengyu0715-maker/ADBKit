package core

import (
	"encoding/json"
	"os"
	"path/filepath"
)

const (
	WindowStateMaximised  = "maximised"
	WindowStateNormal     = "normal"
	WindowStateFullscreen = "fullscreen"
)

// DefaultWindowState is windowed (normal, 1280x800). The window-mode
// setting was removed from the Settings page (v3.5.0): maximised and
// fullscreen are no longer offered, and legacy persisted values are
// normalized to windowed on read (see NormalizeWindowState) so a machine
// that stored fullscreen gets its title bar back on the next launch.
const DefaultWindowState = WindowStateNormal

type windowStateFile struct {
	State string `json:"state"`
	// Main-window bounds (2026-12-12, audit #19): restored on launch so
	// the window reopens where the user left it. Zero = never saved.
	Width  int `json:"width,omitempty"`
	Height int `json:"height,omitempty"`
	X      int `json:"x,omitempty"`
	Y      int `json:"y,omitempty"`
}

// WindowBounds is the persisted main-window geometry.
type WindowBounds struct {
	Width  int
	Height int
	X      int
	Y      int
}

// Valid reports whether the bounds are usable: at least the window's
// minimum size and not absurdly large. Position is not range-checked
// here (multi-monitor coordinates can be negative); main.go clamps the
// window on-screen by only applying position when size is valid, and
// the OS keeps titled windows reachable.
func (b WindowBounds) Valid() bool {
	return b.Width >= 1024 && b.Height >= 720 && b.Width <= 16384 && b.Height <= 16384
}

func readWindowStateFile(dataDir string) windowStateFile {
	var wsf windowStateFile
	if dataDir == "" {
		return wsf
	}
	data, err := os.ReadFile(filepath.Join(dataDir, WindowStateFileName))
	if err != nil {
		return wsf
	}
	_ = json.Unmarshal(data, &wsf)
	return wsf
}

func writeWindowStateFile(dataDir string, wsf windowStateFile) error {
	if err := os.MkdirAll(dataDir, 0o700); err != nil {
		return NewOperationError("save_window_state", "failed to create data directory", err.Error(), true)
	}
	payload, err := json.MarshalIndent(wsf, "", "  ")
	if err != nil {
		return NewOperationError("save_window_state", "failed to marshal state", err.Error(), false)
	}
	tmpPath := filepath.Join(dataDir, WindowStateFileName+".tmp")
	finalPath := filepath.Join(dataDir, WindowStateFileName)
	if err := os.WriteFile(tmpPath, payload, 0o600); err != nil {
		return NewOperationError("save_window_state", "failed to write state file", err.Error(), true)
	}
	if err := os.Rename(tmpPath, finalPath); err != nil {
		os.Remove(tmpPath)
		return NewOperationError("save_window_state", "failed to finalize state file", err.Error(), true)
	}
	return nil
}

// LoadWindowBounds reads the persisted main-window bounds. The zero
// value (Valid() == false) means first run or a legacy file.
func LoadWindowBounds(dataDir string) WindowBounds {
	wsf := readWindowStateFile(dataDir)
	return WindowBounds{Width: wsf.Width, Height: wsf.Height, X: wsf.X, Y: wsf.Y}
}

// SaveWindowBounds persists the main-window bounds, preserving the
// stored window state.
func SaveWindowBounds(dataDir string, bounds WindowBounds) error {
	if dataDir == "" {
		return NewOperationError("save_window_state", "data directory is empty", "", false)
	}
	wsf := readWindowStateFile(dataDir)
	wsf.State = NormalizeWindowState(wsf.State)
	wsf.Width, wsf.Height, wsf.X, wsf.Y = bounds.Width, bounds.Height, bounds.X, bounds.Y
	return writeWindowStateFile(dataDir, wsf)
}

// WindowStateFileName is the small JSON file persisted at startup so main.go
// can read the preferred window state synchronously before creating the
// WebviewWindow. Kept separate from config.json so the App binding's config
// lifecycle (which depends on ServiceStartup) is not on the critical path.
const WindowStateFileName = "window.json"

// LoadWindowState reads the persisted window state from dataDir. Returns
// DefaultWindowState when the file is missing or invalid (first run, broken
// permission, etc.). Legacy "maximised"/"fullscreen" values normalize to
// windowed, so an old install that stored fullscreen starts windowed.
func LoadWindowState(dataDir string) string {
	if dataDir == "" {
		return DefaultWindowState
	}
	data, err := os.ReadFile(filepath.Join(dataDir, WindowStateFileName))
	if err != nil {
		return DefaultWindowState
	}
	var wsf windowStateFile
	if err := json.Unmarshal(data, &wsf); err != nil {
		return DefaultWindowState
	}
	return NormalizeWindowState(wsf.State)
}

// SaveWindowState writes the chosen state atomically (write-then-rename) so
// a half-written file cannot leave main.go reading a truncated value on next
// launch. Input is normalized: legacy "maximised"/"fullscreen" (and any
// invalid value) is stored as DefaultWindowState, so a removed mode can
// never be persisted again.
func SaveWindowState(dataDir, state string) error {
	if dataDir == "" {
		return NewOperationError("save_window_state", "data directory is empty", "", false)
	}
	wsf := readWindowStateFile(dataDir)
	wsf.State = NormalizeWindowState(state)
	return writeWindowStateFile(dataDir, wsf)
}

// NormalizeWindowState returns a valid state. Windowed ("normal") is the
// only supported state since v3.5.0: legacy "maximised"/"fullscreen" values
// (and anything unknown) fall back to DefaultWindowState so a machine that
// persisted fullscreen starts windowed with its title bar back.
func NormalizeWindowState(state string) string {
	switch state {
	case WindowStateNormal:
		return state
	default:
		return DefaultWindowState
	}
}

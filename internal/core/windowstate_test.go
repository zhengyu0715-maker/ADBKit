package core

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoadWindowState_DefaultsWhenMissing(t *testing.T) {
	dataDir := t.TempDir()
	got := LoadWindowState(dataDir)
	if got != DefaultWindowState {
		t.Fatalf("LoadWindowState with missing file = %q, want %q", got, DefaultWindowState)
	}
}

func TestLoadWindowState_EmptyDir(t *testing.T) {
	got := LoadWindowState("")
	if got != DefaultWindowState {
		t.Fatalf("LoadWindowState(\"\") = %q, want %q", got, DefaultWindowState)
	}
}

func TestSaveAndLoadWindowState_RoundTrip(t *testing.T) {
	// Only "normal" is a supported state since v3.5.0; legacy values are
	// normalized to windowed on both save and load.
	cases := []struct {
		in   string
		want string
	}{
		{WindowStateNormal, WindowStateNormal},
		{WindowStateMaximised, WindowStateNormal},
		{WindowStateFullscreen, WindowStateNormal},
	}
	for _, tc := range cases {
		t.Run(tc.in, func(t *testing.T) {
			dataDir := t.TempDir()
			if err := SaveWindowState(dataDir, tc.in); err != nil {
				t.Fatalf("SaveWindowState: %v", err)
			}
			got := LoadWindowState(dataDir)
			if got != tc.want {
				t.Fatalf("round-trip mismatch: got %q want %q", got, tc.want)
			}
		})
	}
}

// A machine that persisted fullscreen/maximised before v3.5.0 (window.json
// still holds the old value) must start windowed, with its title bar back.
func TestLoadWindowState_LegacyValuesNormalizeToWindowed(t *testing.T) {
	for _, legacy := range []string{WindowStateFullscreen, WindowStateMaximised} {
		t.Run(legacy, func(t *testing.T) {
			dataDir := t.TempDir()
			path := filepath.Join(dataDir, WindowStateFileName)
			payload := []byte("{\"state\": \"" + legacy + "\"}\n")
			if err := os.WriteFile(path, payload, 0o600); err != nil {
				t.Fatalf("WriteFile: %v", err)
			}
			got := LoadWindowState(dataDir)
			if got != WindowStateNormal {
				t.Fatalf("legacy %q should normalize to windowed: got %q", legacy, got)
			}
		})
	}
}

func TestSaveWindowState_RejectsEmptyDir(t *testing.T) {
	err := SaveWindowState("", WindowStateNormal)
	if err == nil {
		t.Fatal("expected error for empty dataDir")
	}
}

func TestSaveWindowState_NormalizesInvalidState(t *testing.T) {
	dataDir := t.TempDir()
	if err := SaveWindowState(dataDir, "garbage-state"); err != nil {
		t.Fatalf("SaveWindowState: %v", err)
	}
	got := LoadWindowState(dataDir)
	if got != DefaultWindowState {
		t.Fatalf("invalid input should normalize to default: got %q", got)
	}
}

func TestLoadWindowState_RecoversFromCorruptFile(t *testing.T) {
	dataDir := t.TempDir()
	path := filepath.Join(dataDir, WindowStateFileName)
	if err := os.WriteFile(path, []byte("{ not valid json"), 0o600); err != nil {
		t.Fatalf("WriteFile: %v", err)
	}
	got := LoadWindowState(dataDir)
	if got != DefaultWindowState {
		t.Fatalf("corrupt file should fall back to default: got %q", got)
	}
}

func TestNormalizeWindowState(t *testing.T) {
	cases := map[string]string{
		WindowStateNormal:     WindowStateNormal,
		WindowStateMaximised:  WindowStateNormal,
		WindowStateFullscreen: WindowStateNormal,
		"":                    DefaultWindowState,
		"bogus":               DefaultWindowState,
	}
	for input, want := range cases {
		if got := NormalizeWindowState(input); got != want {
			t.Errorf("NormalizeWindowState(%q) = %q, want %q", input, got, want)
		}
	}
}

func TestSaveWindowState_AtomicWrite(t *testing.T) {
	dataDir := t.TempDir()
	if err := SaveWindowState(dataDir, WindowStateNormal); err != nil {
		t.Fatalf("SaveWindowState: %v", err)
	}
	// After successful save, the .tmp file must not exist.
	tmpPath := filepath.Join(dataDir, WindowStateFileName+".tmp")
	if _, err := os.Stat(tmpPath); !os.IsNotExist(err) {
		t.Fatalf("temp file should not remain after atomic write, stat err = %v", err)
	}
}

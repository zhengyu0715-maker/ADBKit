package app

import (
	"ADBKit/internal/core"
	"testing"
)

func TestGetFloatSelection_EmptyByDefault(t *testing.T) {
	a, _ := newTestApp(t)

	sel := a.GetFloatSelection()
	if sel.TabID != "" || len(sel.Paths) != 0 {
		t.Fatalf("expected empty selection, got %+v", sel)
	}
}

func TestSetFloatSelection_HappyPathAndPersistence(t *testing.T) {
	a, dataDir := newTestApp(t)
	a.cfg.BatTabs = []core.BatTab{
		{ID: "tab-1", Name: "Phone", Files: []string{"/x/a.bat", "/x/b.bat"}},
	}

	if err := a.SetFloatSelection("tab-1", []string{"/x/b.bat", "/x/a.bat"}); err != nil {
		t.Fatalf("SetFloatSelection failed: %v", err)
	}
	sel := a.GetFloatSelection()
	if sel.TabID != "tab-1" || len(sel.Paths) != 2 || sel.Paths[0] != "/x/b.bat" {
		t.Fatalf("unexpected selection: %+v", sel)
	}

	// Saved to disk: a fresh load reads it back.
	cfg, err := core.LoadConfig(dataDir)
	if err != nil {
		t.Fatalf("LoadConfig failed: %v", err)
	}
	if cfg.FloatSelection.TabID != "tab-1" || len(cfg.FloatSelection.Paths) != 2 {
		t.Fatalf("selection not persisted: %+v", cfg.FloatSelection)
	}
}

func TestSetFloatSelection_DropsPathsOutsideTab(t *testing.T) {
	a, _ := newTestApp(t)
	a.cfg.BatTabs = []core.BatTab{
		{ID: "tab-1", Name: "Phone", Files: []string{"/x/a.bat"}},
	}

	if err := a.SetFloatSelection("tab-1", []string{"/x/a.bat", "/y/other.bat"}); err != nil {
		t.Fatalf("SetFloatSelection failed: %v", err)
	}
	sel := a.GetFloatSelection()
	if len(sel.Paths) != 1 || sel.Paths[0] != "/x/a.bat" {
		t.Fatalf("expected only the in-tab path kept, got %+v", sel)
	}
}

func TestSetFloatSelection_RejectsUnknownTab(t *testing.T) {
	a, _ := newTestApp(t)

	if err := a.SetFloatSelection("tab-nope", []string{"/x/a.bat"}); err == nil {
		t.Fatal("expected error for unknown tab")
	}
}

// ReassertFloatWindow must be a safe no-op when no Wails app (and therefore
// no float window) exists — e.g. in tests and before startup — and must
// never show a hidden window.
func TestReassertFloatWindow_NoAppIsNoop(t *testing.T) {
	a, _ := newTestApp(t)

	// No panic, no error: there is no float window to re-assert.
	a.ReassertFloatWindow()
	if a.IsFloatWindowVisible() {
		t.Fatal("float window should not be visible without a running app")
	}
}

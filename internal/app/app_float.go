package app

import (
	"ADBKit/internal/core"
	"ADBKit/internal/platform"
	"github.com/wailsapp/wails/v3/pkg/application"
)

// Float-window visibility events, emitted when the window is shown or
// hidden so the main window's switch stays in sync when the float window
// is closed from its own close control.
const (
	FloatWindowShownEvent  = "float-window-shown"
	FloatWindowHiddenEvent = "float-window-hidden"
)

// floatWindow looks the floating window up by name. The window is created
// hidden at startup (main.go), so a miss means the app is not fully
// started yet. Looking it up each time avoids holding a window reference
// in the service (an exported setter for one would be picked up as a
// binding by the Wails generator).
func (a *App) floatWindow() (application.Window, bool) {
	app := application.Get()
	if app == nil {
		return nil, false
	}
	return app.Window.GetByName(platform.FloatWindowName)
}

func emitFloatEvent(name string) {
	if app := application.Get(); app != nil {
		app.Event.Emit(name, nil)
	}
}

// GetFloatSelection returns the saved floating-window selection: one tab
// plus the ticked command paths inside it. An empty TabID means the user
// has not picked anything yet.
func (a *App) GetFloatSelection() core.FloatSelection {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cfg == nil {
		return core.FloatSelection{}
	}
	sel := a.cfg.FloatSelection
	if sel.Paths == nil {
		sel.Paths = []string{}
	}
	return sel
}

// SetFloatSelection saves the floating-window selection. Paths that are
// not part of the tab are dropped; an unknown tab is an error.
func (a *App) SetFloatSelection(tabID string, paths []string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cfg == nil {
		return core.NewOperationError("set_float_selection", "app config is not available", "", false)
	}
	var tab *core.BatTab
	for i := range a.cfg.BatTabs {
		if a.cfg.BatTabs[i].ID == tabID {
			tab = &a.cfg.BatTabs[i]
			break
		}
	}
	if tab == nil {
		return core.NewOperationError("set_float_selection", "tab not found", tabID, false)
	}
	allowed := make(map[string]bool, len(tab.Files))
	for _, f := range tab.Files {
		allowed[f] = true
	}
	kept := make([]string, 0, len(paths))
	for _, p := range paths {
		if allowed[p] {
			kept = append(kept, p)
		}
	}
	a.cfg.FloatSelection = core.FloatSelection{TabID: tabID, Paths: kept}
	return core.SaveConfig(a.dataDir, a.cfg)
}

// ReassertFloatWindow re-pins a visible floating window to the top of the
// z-order (SetAlwaysOnTop(true)). Wails v3.1.0 creates every WebviewWindow
// as a top-level, unowned HWND (CreateWindowEx gets a NULL hwndParent;
// WebviewWindowOptions has no parent/owner field, and the only owner
// assignment in the framework is the modal path via GWLP_HWNDPARENT, which
// the float window never takes), so the float window is already independent
// of the main window at the Win32 level — but this call makes the
// independence explicit in our code: when the main window minimises, the
// float window's topmost state is re-asserted so it stays above the desktop
// and other apps instead of relying on the incidental default. It never
// shows a hidden window, never un-minimises one, and never activates it:
// a hidden or minimised float window is left exactly as it is.
func (a *App) ReassertFloatWindow() {
	w, ok := a.floatWindow()
	if !ok || !w.IsVisible() || w.IsMinimised() {
		return
	}
	w.SetAlwaysOnTop(true)
}

// ShowFloatWindow shows the floating window (frameless, always on top).
// It is independent of the main window's state: minimising or shrinking
// the main window does not hide it.
func (a *App) ShowFloatWindow() error {
	w, ok := a.floatWindow()
	if !ok {
		return core.NewOperationError("show_float_window", "float window is not available", "", true)
	}
	w.Show()
	emitFloatEvent(FloatWindowShownEvent)
	return nil
}

// HideFloatWindow hides the floating window. Its close control calls this:
// the window itself is only destroyed when the program exits.
func (a *App) HideFloatWindow() {
	if w, ok := a.floatWindow(); ok {
		w.Hide()
	}
	emitFloatEvent(FloatWindowHiddenEvent)
}

// IsFloatWindowVisible reports whether the floating window is currently shown.
func (a *App) IsFloatWindowVisible() bool {
	w, ok := a.floatWindow()
	return ok && w.IsVisible()
}

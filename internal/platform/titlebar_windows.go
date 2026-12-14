//go:build windows

package platform

import (
	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/w32"
)

// MainWindowTitle is the main window's initial title (set in main.go).
// The frontend renames the native window on every route change
// (AppShell useRouteTitle: "Devices", "Dashboard", ...), so this title
// must never be used to look the window up.
const MainWindowTitle = "ADBKit"

// MainWindowName is the main window's Wails name (set in main.go). The
// runtime title-bar update looks the window up by this name, never by
// its title, because the title changes with the route.
const MainWindowName = "adbkit-main"

// FloatWindowName is the floating window's Wails name (looked up by the
// app service to show/hide it). FloatWindowTitle is its window title,
// deliberately different from MainWindowTitle.
const FloatWindowName = "adbkit-float"
const FloatWindowTitle = "ADBKit 悬浮窗"

// Title-bar colours follow the violet-ink surfaces, in DWM 0x00BBGGRR order:
// dark body #12100E, light body #F7F4EF; title text dark #F2EEE8, light #1C1B19.
func TitleBarColour(dark bool) uint32 {
	if dark {
		return 0x000E1012
	}
	return 0x00EFF4F7
}

func TitleBarTextColour(dark bool) uint32 {
	if dark {
		return 0x00E8EEF2
	}
	return 0x00191B1C
}

// IsWindows11OrLater reports Windows 11 (build 22000+). Only there does the
// title bar take the app theme colour; on Windows 10 the title bar follows
// the system light/dark setting instead (Wails SystemDefault).
func IsWindows11OrLater() bool {
	return w32.IsWindowsVersionAtLeast(10, 0, 22000)
}

// ApplyTitleBarTheme repaints the main window's title bar for the given app
// theme, using the same DWM attributes Wails itself applies at window
// creation. The window is looked up by its Wails name, never by title:
// the frontend renames the native window on every route change, so a
// title lookup can never find it. No-op on Windows 10 and when the window
// cannot be found (for example before the main window exists).
func ApplyTitleBarTheme(dark bool) {
	if !IsWindows11OrLater() {
		return
	}
	if !w32.SupportsCustomThemes() {
		return
	}
	app := application.Get()
	if app == nil {
		return
	}
	w, ok := app.Window.GetByName(MainWindowName)
	if !ok || w == nil {
		return
	}
	handle := w.NativeWindow()
	if handle == nil {
		return
	}
	hwnd := uintptr(handle)
	w32.SetTheme(hwnd, dark)
	w32.SetTitleBarColour(hwnd, TitleBarColour(dark))
	w32.SetTitleTextColour(hwnd, TitleBarTextColour(dark))
}

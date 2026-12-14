//go:build !windows

package platform

// MainWindowTitle is the main window's initial title (set in main.go).
// The frontend renames the native window on every route change
// (AppShell useRouteTitle: "Devices", "Dashboard", ...).
const MainWindowTitle = "ADBKit"

// MainWindowName is the main window's Wails name (set in main.go).
const MainWindowName = "adbkit-main"

// FloatWindowName is the floating window's Wails name (looked up by the
// app service to show/hide it). FloatWindowTitle is its window title,
// deliberately different from MainWindowTitle.
const FloatWindowName = "adbkit-float"
const FloatWindowTitle = "ADBKit 悬浮窗"

// TitleBarColour / TitleBarTextColour are Windows-only; on other platforms
// the title bar is not themed from here.
func TitleBarColour(dark bool) uint32 { return 0 }

func TitleBarTextColour(dark bool) uint32 { return 0 }

// IsWindows11OrLater is always false off Windows.
func IsWindows11OrLater() bool { return false }

// ApplyTitleBarTheme is a no-op off Windows.
func ApplyTitleBarTheme(dark bool) {}

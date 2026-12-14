package main

import (
	"embed"

	"log"
	"os"
	"path/filepath"
	"runtime"
	"sync"
	"time"

	appservice "ADBKit/internal/app"
	"ADBKit/internal/core"
	platform "ADBKit/internal/platform"
	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// Wails uses Go's `embed` package to embed the frontend files into the binary.
// Any files in the frontend/dist folder will be embedded into the binary and
// made available to the frontend.
// See https://pkg.go.dev/embed for more information.

//go:embed all:frontend/dist
var assets embed.FS

// resolveStartState returns the start state for the main window: windowed
// (normal, 1280x800), the only start state since v3.5.0. The window-mode
// setting was removed from Settings, and core.LoadWindowState normalizes
// any legacy maximised/fullscreen value in window.json to windowed, so a
// machine that stored fullscreen starts windowed with its title bar back.
// No read is needed here: every value the store can yield means windowed.
func resolveStartState() application.WindowState {
	return application.WindowStateNormal
}

func resolveWebviewUserDataPath() string {
	if runtime.GOOS != "windows" {
		return ""
	}
	dataDir, err := core.ResolveDataDir()
	if err != nil {
		return ""
	}
	return filepath.Join(dataDir, "webview")
}

// resolveAppThemeDark reads the persisted app theme (default dark) so the
// window chrome can be created with the right colours.
func resolveAppThemeDark() bool {
	dataDir, err := core.ResolveDataDir()
	if err != nil {
		return true
	}
	cfg, err := core.LoadConfig(dataDir)
	if err != nil || cfg == nil {
		return true
	}
	switch cfg.Theme {
	case core.ThemeLight:
		return false
	case core.ThemeSystem:
		return platform.SystemPrefersDark()
	default:
		return true
	}
}

// resolveWindowBounds reads the persisted main-window geometry
// (2026-12-12, audit #19). Invalid/absent bounds fall back to the
// 1280x800 default at the OS-chosen position.
func resolveWindowBounds() core.WindowBounds {
	dataDir, err := core.ResolveDataDir()
	if err != nil {
		return core.WindowBounds{}
	}
	return core.LoadWindowBounds(dataDir)
}

// resolveWindowsTitleBar returns the Wails title-bar theme for the main
// window: on Windows 11 the bar takes the app theme colour (explicit
// Dark/Light + CustomTheme with the violet-ink surface colours); on
// Windows 10 it follows the system light/dark setting (SystemDefault, no
// custom colours). No custom-drawn frameless title bar anywhere.
func resolveWindowsTitleBar(dark bool) (application.Theme, application.ThemeSettings) {
	if !platform.IsWindows11OrLater() {
		return application.SystemDefault, application.ThemeSettings{}
	}
	theme := application.Light
	if dark {
		theme = application.Dark
	}
	darkBar := platform.TitleBarColour(true)
	darkText := platform.TitleBarTextColour(true)
	lightBar := platform.TitleBarColour(false)
	lightText := platform.TitleBarTextColour(false)
	return theme, application.ThemeSettings{
		DarkModeActive:    &application.WindowTheme{TitleBarColour: &darkBar, TitleTextColour: &darkText},
		DarkModeInactive:  &application.WindowTheme{TitleBarColour: &darkBar, TitleTextColour: &darkText},
		LightModeActive:   &application.WindowTheme{TitleBarColour: &lightBar, TitleTextColour: &lightText},
		LightModeInactive: &application.WindowTheme{TitleBarColour: &lightBar, TitleTextColour: &lightText},
	}
}

func main() {
	_ = os.Setenv("WEBKIT_DISABLE_COMPOSITING_MODE", "0")
	_ = os.Setenv("GDK_SYNCHRONIZE", "0")
	platform.ConfigureWebKitRenderer()

	service := appservice.NewApp()
	app := application.New(application.Options{
		Name:        "ADBKit",
		Description: "Modern desktop toolkit for ADB, Fastboot, and scrcpy",
		Linux: application.LinuxOptions{
			// Must match StartupWMClass in the Linux .desktop file so docks
			// can match the running window to its icon.
			ApplicationID: "com.drenzzz.adbkit",
		},
		Services: []application.Service{
			application.NewService(service),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
		Windows: application.WindowsOptions{
			WebviewUserDataPath: resolveWebviewUserDataPath(),
		},
	})

	appThemeDark := resolveAppThemeDark()
	windowTheme, windowCustomTheme := resolveWindowsTitleBar(appThemeDark)
	windowBackground := application.NewRGBA(18, 16, 14, 255)
	if !appThemeDark {
		windowBackground = application.NewRGBA(247, 244, 239, 255)
	}
	// Win11 Mica (v3.5.0): a translucent webview over the Mica backdrop.
	// Wails only applies BackdropType when BackgroundType is Translucent,
	// and under Translucent the webview background is forced transparent,
	// so the in-window ambient layer (frontend) provides the themed tint
	// and the glass has colour to bend. The title-bar theme above is
	// untouched: the bar melts into the Mica instead of painting its own
	// flat colour. Win10 has no Mica: it keeps the solid colour above
	// (on pre-22621 Windows the backdrop call would only blur-behind, so
	// the gate is Win11, matching the title-bar gate).
	windowBackgroundType := application.BackgroundTypeSolid
	windowBackdrop := application.Auto
	if platform.IsWindows11OrLater() {
		windowBackgroundType = application.BackgroundTypeTranslucent
		windowBackdrop = application.Mica
	}
	bounds := resolveWindowBounds()
	windowWidth, windowHeight := 1280, 800
	windowX, windowY := 0, 0
	if bounds.Valid() {
		windowWidth, windowHeight = bounds.Width, bounds.Height
		windowX, windowY = bounds.X, bounds.Y
	}
	window := app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:             platform.MainWindowName,
		Title:            platform.MainWindowTitle,
		Width:            windowWidth,
		Height:           windowHeight,
		X:                windowX,
		Y:                windowY,
		MinWidth:         1024,
		MinHeight:        720,
		StartState:       resolveStartState(),
		BackgroundColour: windowBackground,
		BackgroundType:   windowBackgroundType,
		EnableFileDrop:   true,
		Windows: application.WindowsWindow{
			Theme:        windowTheme,
			CustomTheme:  windowCustomTheme,
			BackdropType: windowBackdrop,
		},
		Linux: application.LinuxWindow{
			WebviewGpuPolicy: application.WebviewGpuPolicyAlways,
		},
		URL: "/",
	})
	window.OnWindowEvent(events.Common.WindowFilesDropped, func(event *application.WindowEvent) {
		app.Event.Emit(fileDropEvent, event.Context().DroppedFiles())
	})

	// Persist main-window bounds (debounced) so the next launch reopens
	// at the same size and position. Saved on move/resize settle and
	// once more on close.
	var boundsMu sync.Mutex
	var boundsTimer *time.Timer
	saveBounds := func() {
		dataDir, err := core.ResolveDataDir()
		if err != nil {
			return
		}
		w, h := window.Size()
		x, y := window.Position()
		_ = core.SaveWindowBounds(dataDir, core.WindowBounds{Width: w, Height: h, X: x, Y: y})
	}
	scheduleSaveBounds := func() {
		boundsMu.Lock()
		defer boundsMu.Unlock()
		if boundsTimer != nil {
			boundsTimer.Stop()
		}
		boundsTimer = time.AfterFunc(500*time.Millisecond, saveBounds)
	}
	window.OnWindowEvent(events.Common.WindowDidResize, func(event *application.WindowEvent) {
		scheduleSaveBounds()
	})
	window.OnWindowEvent(events.Common.WindowDidMove, func(event *application.WindowEvent) {
		scheduleSaveBounds()
	})

	// Floating command window (v3.5.0): created hidden at startup, shown
	// on demand from the Devices page. Frameless and always on top, with
	// a transparent background so the glass card inside frosts whatever
	// is behind it; ~280px wide, compact two-column command buttons.
	// It is independent of the main window: Wails v3.1.0 creates every
	// WebviewWindow as a top-level, unowned HWND (CreateWindowEx gets a
	// NULL hwndParent; WebviewWindowOptions has no parent/owner field,
	// and the only owner assignment in the framework is the modal path
	// via GWLP_HWNDPARENT, which this window never takes), so minimising
	// the main window or switching to another app does not hide it — and
	// AlwaysOnTop (WS_EX_TOPMOST) plus its own taskbar button
	// (WS_EX_APPWINDOW, HiddenOnTaskbar unset) keep it above the desktop
	// and other apps. The WindowMinimise hook below re-asserts that
	// topmost state when the main window minimises, so the independence
	// is enforced in our code rather than relying on the default alone.
	floatWindow := app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:           platform.FloatWindowName,
		Title:          platform.FloatWindowTitle,
		Width:          300,
		Height:         440,
		MinWidth:       260,
		MinHeight:      200,
		MaxWidth:       400,
		MaxHeight:      800,
		Frameless:      true,
		AlwaysOnTop:    true,
		BackgroundType: application.BackgroundTypeTransparent,
		Hidden:         true,
		// No Aero shadow/border: Windows draws it on the rectangular
		// window bounds, which floated detached around the rounded,
		// inset glass panel (2026-12-14). The panel carries its own
		// shadow.
		Windows: application.WindowsWindow{
			DisableFramelessWindowDecorations: true,
		},
		URL: "/#/float",
	})
	// The float window is closed only by program exit: an OS close request
	// (Alt+F4, taskbar) hides it instead. The hook runs before the
	// built-in destroy listener, and Cancel stops that listener.
	floatWindow.RegisterHook(events.Common.WindowClosing, func(event *application.WindowEvent) {
		event.Cancel()
		service.HideFloatWindow()
	})
	// Closing the main window quits the program even while the float
	// window is open; otherwise the app would keep running with only the
	// float window and no way back to the main window.
	window.RegisterHook(events.Common.WindowClosing, func(event *application.WindowEvent) {
		saveBounds()
		app.Quit()
	})
	// Minimising the main window must not take the float window with it:
	// re-assert the float window's topmost state on minimise so it stays
	// above the desktop and other apps. ReassertFloatWindow only touches
	// a float window that is already visible — a hidden or minimised one
	// is left exactly as it is, and this never shows or activates it.
	window.RegisterHook(events.Common.WindowMinimise, func(event *application.WindowEvent) {
		service.ReassertFloatWindow()
	})

	err := app.Run()
	if err != nil {
		log.Fatal(err)
	}
}

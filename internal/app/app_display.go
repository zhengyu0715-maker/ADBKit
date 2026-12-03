package app

import (
	"ADBKit/internal/core"
	"ADBKit/internal/device"
	"strings"
)

// colorModeCommands returns the configured color-mode shell commands.
// Both are empty until the user fills them in.
func (a *App) colorModeCommands() (string, string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cfg == nil {
		return "", ""
	}
	return a.cfg.ColorModeReadCommand, a.cfg.ColorModeSetCommand
}

// GetDisplayStatus returns refresh rate, resolution, screen state and
// color mode for the device. Unknown readings come back empty/zero.
func (a *App) GetDisplayStatus(serial string) (device.DisplayStatus, error) {
	return auditAction(a, "get_display_status", func() (device.DisplayStatus, error) {
		return a.dispSvc.GetDisplayStatus(a.ctx, serial)
	})
}

// SetColorMode switches the display color mode using the configured set
// command. It errors cleanly while no command is configured.
func (a *App) SetColorMode(serial string, mode string) (string, error) {
	return auditAction(a, "set_color_mode", func() (string, error) {
		return a.dispSvc.SetColorMode(a.ctx, serial, mode)
	})
}

// SetRefreshRateOverlay shows or hides the SurfaceFlinger refresh-rate
// overlay (transaction 1034).
func (a *App) SetRefreshRateOverlay(serial string, show bool) (string, error) {
	return auditAction(a, "set_refresh_rate_overlay", func() (string, error) {
		return a.dispSvc.SetRefreshRateOverlay(a.ctx, serial, show)
	})
}

// GetAutoInstallSettings returns the post-connect APK install settings.
func (a *App) GetAutoInstallSettings() core.AutoInstallSettings {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cfg == nil {
		return core.AutoInstallSettings{APKPath: core.DefaultAutoInstallAPKPath}
	}
	apkPath := a.cfg.AutoInstallAPKPath
	if strings.TrimSpace(apkPath) == "" {
		apkPath = core.DefaultAutoInstallAPKPath
	}
	return core.AutoInstallSettings{
		Enabled: a.cfg.AutoInstallEnabled,
		APKPath: apkPath,
	}
}

// SaveAutoInstallSettings persists the post-connect APK install settings.
func (a *App) SaveAutoInstallSettings(settings core.AutoInstallSettings) error {
	return auditVoidAction(a, "save_auto_install_settings", func() error {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.cfg == nil {
			return core.NewOperationError("save_auto_install_settings", "app config is not available", "", false)
		}
		a.cfg.AutoInstallEnabled = settings.Enabled
		a.cfg.AutoInstallAPKPath = strings.TrimSpace(settings.APKPath)
		return core.SaveConfig(a.dataDir, a.cfg)
	})
}

// GetColorModeCommands returns the configured color-mode shell commands.
func (a *App) GetColorModeCommands() core.ColorModeCommands {
	readCmd, setCmd := a.colorModeCommands()
	return core.ColorModeCommands{ReadCommand: readCmd, SetCommand: setCmd}
}

// SaveColorModeCommands persists the color-mode shell commands.
func (a *App) SaveColorModeCommands(commands core.ColorModeCommands) error {
	return auditVoidAction(a, "save_color_mode_commands", func() error {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.cfg == nil {
			return core.NewOperationError("save_color_mode_commands", "app config is not available", "", false)
		}
		a.cfg.ColorModeReadCommand = strings.TrimSpace(commands.ReadCommand)
		a.cfg.ColorModeSetCommand = strings.TrimSpace(commands.SetCommand)
		return core.SaveConfig(a.dataDir, a.cfg)
	})
}

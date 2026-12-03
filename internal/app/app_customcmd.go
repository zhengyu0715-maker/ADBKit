package app

import (
	"ADBKit/internal/core"
	"ADBKit/internal/customcmd"
	"strings"
)

// GetBatFolder returns the persisted .bat import folder.
func (a *App) GetBatFolder() string {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cfg == nil {
		return ""
	}
	return a.cfg.BatFolder
}

// SaveBatFolder persists the .bat import folder.
func (a *App) SaveBatFolder(folder string) error {
	return auditVoidAction(a, "save_bat_folder", func() error {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.cfg == nil {
			return core.NewOperationError("save_bat_folder", "app config is not available", "", false)
		}
		a.cfg.BatFolder = strings.TrimSpace(folder)
		return core.SaveConfig(a.dataDir, a.cfg)
	})
}

// ListBatFiles lists the dispatchable .bat files in the given folder.
func (a *App) ListBatFiles(folder string) ([]customcmd.BatEntry, error) {
	return auditAction(a, "list_bat_files", func() ([]customcmd.BatEntry, error) {
		return a.batSvc.ListBatFiles(folder)
	})
}

// RunBatFile dispatches the adb commands of one .bat file to the device.
func (a *App) RunBatFile(serial string, path string) (customcmd.BatRunResult, error) {
	return auditAction(a, "run_bat_file", func() (customcmd.BatRunResult, error) {
		return a.batSvc.RunBat(a.ctx, serial, path)
	})
}

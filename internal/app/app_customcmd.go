package app

import (
	"ADBKit/internal/core"
	"ADBKit/internal/customcmd"
	"fmt"
	"path/filepath"
	"strings"
	"time"
)

// GetBatTabs returns the imported .bat tabs with their buttons resolved,
// grouped and sorted for display.
func (a *App) GetBatTabs() []customcmd.BatTabView {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cfg == nil {
		return []customcmd.BatTabView{}
	}
	return a.batTabViews()
}

// AddBatTab imports the given .bat files as a new tab. The tab is named
// after the folder the first file lives in (suffixed when the name is
// already taken) and can be renamed afterwards.
func (a *App) AddBatTab(files []string) (customcmd.BatTabView, error) {
	return auditAction(a, "add_bat_tab", func() (customcmd.BatTabView, error) {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.cfg == nil {
			return customcmd.BatTabView{}, core.NewOperationError("add_bat_tab", "app config is not available", "", false)
		}

		cleaned := cleanBatPaths(files)
		if len(cleaned) == 0 {
			return customcmd.BatTabView{}, core.NewOperationError("add_bat_tab", "no .bat files selected", "choose at least one .bat file", false)
		}

		tab := core.BatTab{
			ID:    fmt.Sprintf("tab-%d", time.Now().UnixNano()),
			Name:  a.uniqueBatTabName(filepath.Base(filepath.Dir(cleaned[0]))),
			Files: cleaned,
		}
		a.cfg.BatTabs = append(a.cfg.BatTabs, tab)
		if err := core.SaveConfig(a.dataDir, a.cfg); err != nil {
			return customcmd.BatTabView{}, err
		}
		return a.batTabView(tab), nil
	})
}

// RenameBatTab renames one imported tab.
func (a *App) RenameBatTab(id string, name string) error {
	return auditVoidAction(a, "rename_bat_tab", func() error {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.cfg == nil {
			return core.NewOperationError("rename_bat_tab", "app config is not available", "", false)
		}
		trimmed := strings.TrimSpace(name)
		if trimmed == "" {
			return core.NewOperationError("rename_bat_tab", "tab name is required", "name must not be empty", false)
		}
		for i := range a.cfg.BatTabs {
			if a.cfg.BatTabs[i].ID == id {
				a.cfg.BatTabs[i].Name = trimmed
				return core.SaveConfig(a.dataDir, a.cfg)
			}
		}
		return core.NewOperationError("rename_bat_tab", "tab not found", id, false)
	})
}

// DeleteBatTab removes one imported tab and all of its buttons.
func (a *App) DeleteBatTab(id string) error {
	return auditVoidAction(a, "delete_bat_tab", func() error {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.cfg == nil {
			return core.NewOperationError("delete_bat_tab", "app config is not available", "", false)
		}
		for i := range a.cfg.BatTabs {
			if a.cfg.BatTabs[i].ID == id {
				a.cfg.BatTabs = append(a.cfg.BatTabs[:i], a.cfg.BatTabs[i+1:]...)
				return core.SaveConfig(a.dataDir, a.cfg)
			}
		}
		return core.NewOperationError("delete_bat_tab", "tab not found", id, false)
	})
}

// RunBatFile dispatches the adb commands of one .bat file to the device.
func (a *App) RunBatFile(serial string, path string) (customcmd.BatRunResult, error) {
	return auditAction(a, "run_bat_file", func() (customcmd.BatRunResult, error) {
		return a.batSvc.RunBat(a.ctx, serial, path)
	})
}

// batTabViews resolves every stored tab. Callers must hold a.mu.
func (a *App) batTabViews() []customcmd.BatTabView {
	views := make([]customcmd.BatTabView, 0, len(a.cfg.BatTabs))
	for _, tab := range a.cfg.BatTabs {
		views = append(views, a.batTabView(tab))
	}
	return views
}

func (a *App) batTabView(tab core.BatTab) customcmd.BatTabView {
	return customcmd.BatTabView{
		ID:     tab.ID,
		Name:   tab.Name,
		Groups: a.batSvc.ResolveEntries(tab.Files),
	}
}

// uniqueBatTabName returns name, or name with a numeric suffix when a tab
// already uses it. Callers must hold a.mu.
func (a *App) uniqueBatTabName(name string) string {
	if strings.TrimSpace(name) == "" {
		name = "Imported"
	}
	taken := make(map[string]bool, len(a.cfg.BatTabs))
	for _, tab := range a.cfg.BatTabs {
		taken[tab.Name] = true
	}
	if !taken[name] {
		return name
	}
	for i := 2; ; i++ {
		candidate := fmt.Sprintf("%s (%d)", name, i)
		if !taken[candidate] {
			return candidate
		}
	}
}

// cleanBatPaths trims, keeps only .bat paths and de-duplicates while
// preserving selection order.
func cleanBatPaths(files []string) []string {
	seen := make(map[string]bool, len(files))
	cleaned := []string{}
	for _, file := range files {
		trimmed := strings.TrimSpace(file)
		if trimmed == "" || seen[trimmed] {
			continue
		}
		if !strings.HasSuffix(strings.ToLower(trimmed), ".bat") {
			continue
		}
		seen[trimmed] = true
		cleaned = append(cleaned, trimmed)
	}
	return cleaned
}

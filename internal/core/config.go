package core

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// AppConfig holds the persistent configuration for ADBKit.
type AppConfig struct {
	AdbPath              string                 `json:"adb_path"`
	FastbootPath         string                 `json:"fastboot_path"`
	ScrcpyPath           string                 `json:"scrcpy_path"`
	SetupCompleted       bool                   `json:"setup_completed"`
	Theme                string                 `json:"theme"`
	Language             string                 `json:"language"`
	BinaryVersions       map[string]string      `json:"binary_versions"`
	DeviceNicknames      map[string]string      `json:"device_nicknames"`
	WirelessHistory      []WirelessHistoryEntry `json:"wireless_history"`
	LogcatBufferLimit    int                    `json:"logcat_buffer_limit"`
	ScrcpyOptions        ScrcpyOptions          `json:"scrcpy_options"`
	ScrcpyPresets        []ScrcpyPreset         `json:"scrcpy_presets"`
	DefaultTerminalMode  string                 `json:"default_terminal_mode"`
	AutoRefreshDevices   bool                   `json:"auto_refresh_devices"`
	DeviceRefreshSeconds int                    `json:"device_refresh_seconds"`
	AuditEnabled         bool                   `json:"audit_enabled"`

	// AutoInstallEnabled / AutoInstallAPKPath control the optional
	// "install this APK right after a wireless connect" step.
	AutoInstallEnabled bool   `json:"auto_install_enabled"`
	AutoInstallAPKPath string `json:"auto_install_apk_path"`

	// BatFolder is the legacy single-folder .bat import setting. It is
	// migrated into BatTabs on load and no longer written by the UI.
	BatFolder string `json:"bat_folder"`

	// BatTabs holds the imported .bat command sets, one tab per import
	// batch (e.g. one tab per phone model).
	BatTabs []BatTab `json:"bat_tabs"`

	// FloatSelection is the floating window's saved selection: one tab
	// plus the ticked command paths inside it. An empty TabID means the
	// user has not picked anything yet, and the float window must not
	// open until they do.
	FloatSelection FloatSelection `json:"float_selection"`
}

// FloatSelection is one saved floating-window pick: a tab plus the
// ticked .bat paths inside it.
type FloatSelection struct {
	TabID string   `json:"tab_id"`
	Paths []string `json:"paths"`
}

// BatTab is one imported set of .bat command files. Only file paths are
// stored; contents are read live so edits to a .bat take effect without
// re-importing.
type BatTab struct {
	ID    string   `json:"id"`
	Name  string   `json:"name"`
	Files []string `json:"files"`
}

// DefaultAutoInstallAPKPath is the ShowPattern build the auto-install step
// targets out of the box.
const DefaultAutoInstallAPKPath = `E:\ShowPattern\tpyrced_ShowPattern_debug_v2.9.4_202611101442.apk`

type WirelessHistoryEntry struct {
	Address string `json:"address"`
	Name    string `json:"name"`
}

const (
	ThemeDark   = "dark"
	ThemeLight  = "light"
	ThemeSystem = "system"

	LanguageEN = "en"
	LanguageZH = "zh"

	DefaultLogcatBufferLimit    = 5000
	DefaultTerminalMode         = "adb-shell"
	DefaultDeviceRefreshSeconds = 8
)

// DefaultConfig returns a fresh config with empty paths.
func DefaultConfig() *AppConfig {
	return &AppConfig{
		Theme:                ThemeDark,
		Language:             LanguageEN,
		BinaryVersions:       make(map[string]string),
		DeviceNicknames:      make(map[string]string),
		WirelessHistory:      []WirelessHistoryEntry{},
		LogcatBufferLimit:    DefaultLogcatBufferLimit,
		ScrcpyOptions:        DefaultScrcpyOptions(),
		ScrcpyPresets:        []ScrcpyPreset{},
		DefaultTerminalMode:  DefaultTerminalMode,
		AutoRefreshDevices:   true,
		DeviceRefreshSeconds: DefaultDeviceRefreshSeconds,
		AutoInstallAPKPath:   DefaultAutoInstallAPKPath,
		BatTabs:              []BatTab{},
	}
}

// LoadConfig reads config from disk, returning a default if missing.
func LoadConfig(dataDir string) (*AppConfig, error) {
	path := filepath.Join(dataDir, "config.json")
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return DefaultConfig(), nil
		}
		return nil, NewOperationError("config", "failed to read config", err.Error(), true)
	}

	cfg := DefaultConfig()
	if err := json.Unmarshal(data, cfg); err != nil {
		return nil, NewOperationError("config", "failed to parse config", err.Error(), false)
	}
	if cfg.Theme == "" {
		cfg.Theme = ThemeDark
	}
	if cfg.Language != LanguageEN && cfg.Language != LanguageZH {
		cfg.Language = LanguageEN
	}
	if cfg.BinaryVersions == nil {
		cfg.BinaryVersions = make(map[string]string)
	}
	if cfg.DeviceNicknames == nil {
		cfg.DeviceNicknames = make(map[string]string)
	}
	if cfg.WirelessHistory == nil {
		cfg.WirelessHistory = []WirelessHistoryEntry{}
	}
	if cfg.LogcatBufferLimit <= 0 {
		cfg.LogcatBufferLimit = DefaultLogcatBufferLimit
	}
	if cfg.ScrcpyPresets == nil {
		cfg.ScrcpyPresets = []ScrcpyPreset{}
	}
	if cfg.DefaultTerminalMode == "" {
		cfg.DefaultTerminalMode = DefaultTerminalMode
	}
	if cfg.DeviceRefreshSeconds <= 0 {
		cfg.DeviceRefreshSeconds = DefaultDeviceRefreshSeconds
	}
	if cfg.BatTabs == nil {
		cfg.BatTabs = []BatTab{}
	}
	migrateBatFolder(cfg)
	return cfg, nil
}

// migrateBatFolder converts the legacy single-folder .bat import into one
// BatTab named after the folder. It runs at most once per config: the
// legacy field is cleared so a later save persists the migration and the
// tab is not recreated after the user deletes it.
func migrateBatFolder(cfg *AppConfig) {
	if cfg.BatFolder == "" || len(cfg.BatTabs) > 0 {
		return
	}
	entries, err := os.ReadDir(cfg.BatFolder)
	if err != nil {
		return
	}
	files := []string{}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		if strings.HasSuffix(strings.ToLower(entry.Name()), ".bat") {
			files = append(files, filepath.Join(cfg.BatFolder, entry.Name()))
		}
	}
	if len(files) == 0 {
		return
	}
	sort.Strings(files)
	cfg.BatTabs = append(cfg.BatTabs, BatTab{
		ID:    "tab-legacy",
		Name:  filepath.Base(cfg.BatFolder),
		Files: files,
	})
	cfg.BatFolder = ""
}

// SaveConfig persists the config to disk.
func SaveConfig(dataDir string, cfg *AppConfig) error {
	path := filepath.Join(dataDir, "config.json")
	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return NewOperationError("config", "failed to marshal config", err.Error(), true)
	}
	return WriteFileAtomicWithMode(path, data, 0o600)
}

// BinaryPaths holds resolved binary paths for command execution.
type BinaryPaths struct {
	Adb      string
	Fastboot string
	Scrcpy   string
}

// GetBinaryPaths returns a function that resolves binary paths from the current config.
// Empty config paths fall back to bare names so exec.LookPath handles discovery.
func GetBinaryPaths(cfg *AppConfig) func() BinaryPaths {
	return func() BinaryPaths {
		adb := cfg.AdbPath
		if adb == "" {
			adb = BinaryNameAdb
		}
		fastboot := cfg.FastbootPath
		if fastboot == "" {
			fastboot = BinaryNameFastboot
		}
		scrcpy := resolveScrcpyPath(cfg.ScrcpyPath)
		return BinaryPaths{Adb: adb, Fastboot: fastboot, Scrcpy: scrcpy}
	}
}

// resolveScrcpyPath picks the scrcpy executable: an explicit config path
// wins, then the copy bundled next to the application executable
// (<exe dir>/scrcpy/), then the bare name for PATH lookup.
func resolveScrcpyPath(configured string) string {
	if configured != "" {
		return configured
	}
	if bundled := BundledScrcpyPath(); bundled != "" {
		return bundled
	}
	return BinaryNameScrcpy
}

// BundledScrcpyPath returns the scrcpy executable shipped alongside the
// application (<exe dir>/scrcpy/scrcpy[.exe]), or "" when no bundled copy
// exists. The bundled folder also contains its own adb.exe; it is never
// used as the default adb — only scrcpy is resolved from the bundle.
func BundledScrcpyPath() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	return bundledScrcpyPathIn(filepath.Dir(exe))
}

func bundledScrcpyPathIn(exeDir string) string {
	candidate := filepath.Join(exeDir, "scrcpy", BinaryExecutableName(BinaryNameScrcpy))
	if _, err := os.Stat(candidate); err != nil {
		return ""
	}
	return candidate
}

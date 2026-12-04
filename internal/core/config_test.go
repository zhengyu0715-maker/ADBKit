package core

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestLoadConfigKeepsScrcpyDefaultsForLegacyConfig(t *testing.T) {
	dataDir := t.TempDir()
	configPath := filepath.Join(dataDir, "config.json")
	if err := os.WriteFile(configPath, []byte(`{"theme":"dark"}`), 0o600); err != nil {
		t.Fatal(err)
	}

	config, err := LoadConfig(dataDir)
	if err != nil {
		t.Fatal(err)
	}

	if !reflect.DeepEqual(config.ScrcpyOptions, DefaultScrcpyOptions()) {
		t.Fatalf("legacy config options = %#v, want defaults %#v", config.ScrcpyOptions, DefaultScrcpyOptions())
	}
}

func TestScrcpyOptionsRoundTrip(t *testing.T) {
	dataDir := t.TempDir()
	expected := DefaultScrcpyOptions()
	expected.MaxSize = 1440
	expected.MaxFPS = 60
	expected.NoAudio = true

	config := DefaultConfig()
	config.ScrcpyOptions = expected
	if err := SaveConfig(dataDir, config); err != nil {
		t.Fatal(err)
	}

	loaded, err := LoadConfig(dataDir)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(loaded.ScrcpyOptions, expected) {
		t.Fatalf("loaded options = %#v, want %#v", loaded.ScrcpyOptions, expected)
	}

	data, err := os.ReadFile(filepath.Join(dataDir, "config.json"))
	if err != nil {
		t.Fatal(err)
	}
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil {
		t.Fatal(err)
	}
	if _, ok := raw["scrcpy_options"]; !ok {
		t.Fatal("config.json does not contain scrcpy_options")
	}
}

func TestWirelessHistoryRoundTrip(t *testing.T) {
	dataDir := t.TempDir()
	expected := DefaultConfig()
	expected.WirelessHistory = []WirelessHistoryEntry{
		{Address: "192.168.1.5:5555", Name: "Pixel"},
	}

	if err := SaveConfig(dataDir, expected); err != nil {
		t.Fatal(err)
	}

	loaded, err := LoadConfig(dataDir)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(loaded.WirelessHistory, expected.WirelessHistory) {
		t.Fatalf("loaded wireless history = %#v, want %#v", loaded.WirelessHistory, expected.WirelessHistory)
	}
}

func TestBundledScrcpyPathIn(t *testing.T) {
	exeDir := t.TempDir()
	if got := bundledScrcpyPathIn(exeDir); got != "" {
		t.Fatalf("bundledScrcpyPathIn without bundle = %q; want empty", got)
	}

	scrcpyDir := filepath.Join(exeDir, "scrcpy")
	if err := os.MkdirAll(scrcpyDir, 0o755); err != nil {
		t.Fatal(err)
	}
	exePath := filepath.Join(scrcpyDir, BinaryExecutableName(BinaryNameScrcpy))
	if err := os.WriteFile(exePath, []byte("fake"), 0o755); err != nil {
		t.Fatal(err)
	}
	if got := bundledScrcpyPathIn(exeDir); got != exePath {
		t.Fatalf("bundledScrcpyPathIn = %q; want %q", got, exePath)
	}
}

func TestResolveScrcpyPath_ConfigWins(t *testing.T) {
	if got := resolveScrcpyPath("/custom/scrcpy"); got != "/custom/scrcpy" {
		t.Fatalf("resolveScrcpyPath(configured) = %q; want configured path", got)
	}
	if got := resolveScrcpyPath(""); got != BinaryNameScrcpy && got != BundledScrcpyPath() {
		t.Fatalf("resolveScrcpyPath(\"\") = %q; want bundled path or bare name", got)
	}
}

func TestLoadConfigMigratesBatFolderToTab(t *testing.T) {
	dataDir := t.TempDir()
	batDir := filepath.Join(dataDir, "亮度指令")
	if err := os.MkdirAll(batDir, 0o755); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"2000nit HBM.bat", "1nit.bat", "notes.txt"} {
		if err := os.WriteFile(filepath.Join(batDir, name), []byte("adb shell wm size\n"), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	legacy := `{"theme":"dark","bat_folder":` + jsonString(batDir) + `}`
	if err := os.WriteFile(filepath.Join(dataDir, "config.json"), []byte(legacy), 0o600); err != nil {
		t.Fatal(err)
	}

	config, err := LoadConfig(dataDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(config.BatTabs) != 1 {
		t.Fatalf("BatTabs = %+v; want one migrated tab", config.BatTabs)
	}
	tab := config.BatTabs[0]
	if tab.Name != "亮度指令" {
		t.Fatalf("tab name = %q; want folder base name", tab.Name)
	}
	if len(tab.Files) != 2 {
		t.Fatalf("tab files = %v; want the two .bat files", tab.Files)
	}
	if config.BatFolder != "" {
		t.Fatalf("BatFolder = %q; want cleared after migration", config.BatFolder)
	}
}

func TestLoadConfigLegacyWithoutBatFolder(t *testing.T) {
	dataDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dataDir, "config.json"), []byte(`{"theme":"dark","color_mode_read_command":"x"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	config, err := LoadConfig(dataDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(config.BatTabs) != 0 {
		t.Fatalf("BatTabs = %+v; want none", config.BatTabs)
	}
}

func jsonString(value string) string {
	data, _ := json.Marshal(value)
	return string(data)
}

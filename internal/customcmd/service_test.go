package customcmd

import (
	"ADBKit/internal/core"
	"context"
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestListBatFiles(t *testing.T) {
	dir := t.TempDir()
	files := map[string]string{
		"刷新率开关.bat":      "@echo off\nadb shell service call SurfaceFlinger 1034 i32 1\nadb shell service call SurfaceFlinger 1034 i32 0\n",
		"brightness.BAT": "adb shell settings put system screen_brightness 128\n",
		"notes.txt":      "adb shell wm size\n",
		"empty.bat":      "@echo off\npause\n",
	}
	for name, content := range files {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(content), 0o644); err != nil {
			t.Fatalf("write %s: %v", name, err)
		}
	}
	if err := os.Mkdir(filepath.Join(dir, "sub.bat"), 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}

	svc := NewService(func() core.BinaryPaths { return core.BinaryPaths{Adb: "adb"} })
	entries, err := svc.ListBatFiles(dir)
	if err != nil {
		t.Fatalf("ListBatFiles failed: %v", err)
	}
	if len(entries) != 3 {
		t.Fatalf("ListBatFiles returned %d entries; want 3: %+v", len(entries), entries)
	}

	byName := make(map[string]BatEntry)
	for _, entry := range entries {
		byName[entry.Name] = entry
	}
	if entry, ok := byName["刷新率开关"]; !ok || entry.CommandCount != 2 {
		t.Fatalf("刷新率开关 entry = %+v, %v; want count 2", entry, ok)
	}
	if entry, ok := byName["brightness"]; !ok || entry.CommandCount != 1 {
		t.Fatalf("brightness entry = %+v, %v; want count 1", entry, ok)
	}
	if entry, ok := byName["empty"]; !ok || entry.CommandCount != 0 {
		t.Fatalf("empty entry = %+v, %v; want count 0", entry, ok)
	}
}

func TestRunBat_DispatchesToSerial(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	logPath := filepath.Join(dir, "calls.log")
	script := "#!/bin/sh\necho \"$@\" >> \"" + logPath + "\"\necho \"ok-$2\"\n"
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	batPath := filepath.Join(dir, "toggle.bat")
	content := "@echo off\nadb shell service call SurfaceFlinger 1034 i32 1\npause\nadb shell wm size\n"
	if err := os.WriteFile(batPath, []byte(content), 0o644); err != nil {
		t.Fatalf("write bat: %v", err)
	}

	svc := NewService(func() core.BinaryPaths { return core.BinaryPaths{Adb: adbPath} })
	result, err := svc.RunBat(context.Background(), "192.168.1.100:10000", batPath)
	if err != nil {
		t.Fatalf("RunBat failed: %v", err)
	}
	if !result.Success {
		t.Fatalf("RunBat Success = false: %+v", result)
	}
	if len(result.Results) != 2 {
		t.Fatalf("RunBat results = %d; want 2", len(result.Results))
	}
	if result.Results[0].Command != "adb -s 192.168.1.100:10000 shell service call SurfaceFlinger 1034 i32 1" {
		t.Fatalf("first command = %q", result.Results[0].Command)
	}

	log, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatalf("read call log: %v", err)
	}
	want := "-s 192.168.1.100:10000 shell service call SurfaceFlinger 1034 i32 1\n-s 192.168.1.100:10000 shell wm size\n"
	if string(log) != want {
		t.Fatalf("calls = %q; want %q", string(log), want)
	}
}

func TestRunBat_NoAdbCommands(t *testing.T) {
	dir := t.TempDir()
	batPath := filepath.Join(dir, "empty.bat")
	if err := os.WriteFile(batPath, []byte("@echo off\npause\n"), 0o644); err != nil {
		t.Fatalf("write bat: %v", err)
	}

	svc := NewService(func() core.BinaryPaths { return core.BinaryPaths{Adb: "adb"} })
	if _, err := svc.RunBat(context.Background(), "serial", batPath); err == nil {
		t.Fatal("expected error when file has no adb commands")
	}
}

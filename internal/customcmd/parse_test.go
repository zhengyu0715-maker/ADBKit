package customcmd

import (
	"reflect"
	"testing"
)

func TestParseBatCommands_ExtractsOnlyAdbLines(t *testing.T) {
	content := "@echo off\r\n" +
		"rem this is a comment\r\n" +
		":: another comment\r\n" +
		"echo Switching...\r\n" +
		"adb shell service call SurfaceFlinger 1034 i32 1\r\n" +
		"pause\r\n" +
		"adb shell service call SurfaceFlinger 1034 i32 0\r\n" +
		"goto loop\r\n" +
		":loop\r\n" +
		"set FOO=bar\r\n" +
		"if errorlevel 1 goto end\r\n"

	got := ParseBatCommands(content)
	want := []string{
		"adb shell service call SurfaceFlinger 1034 i32 1",
		"adb shell service call SurfaceFlinger 1034 i32 0",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ParseBatCommands = %v; want %v", got, want)
	}
}

func TestParseBatCommands_StripsRedirectionsAndAtSign(t *testing.T) {
	content := "@adb -d usb >nul 2>&1\n" +
		"adb connect 192.168.1.100:10000 >nul 2>&1\n" +
		"ADB SHELL wm size 2>nul\n"

	got := ParseBatCommands(content)
	want := []string{
		"adb -d usb",
		"adb connect 192.168.1.100:10000",
		"ADB SHELL wm size",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ParseBatCommands = %v; want %v", got, want)
	}
}

func TestParseBatCommands_KeepsQuotedPaths(t *testing.T) {
	content := "adb install -r \"C:\\My Files\\app.apk\"\n"
	got := ParseBatCommands(content)
	want := []string{`adb install -r "C:\My Files\app.apk"`}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ParseBatCommands = %v; want %v", got, want)
	}
}

func TestSplitArgs(t *testing.T) {
	got := SplitArgs(`adb -s "192.168.1.100:10000" install -r "C:\a b\app.apk"`)
	want := []string{"adb", "-s", "192.168.1.100:10000", "install", "-r", `C:\a b\app.apk`}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("SplitArgs = %v; want %v", got, want)
	}
}

func TestBuildAdbArgs_InjectsSerial(t *testing.T) {
	args, display := BuildAdbArgs("adb shell wm size", "serial1")
	want := []string{"-s", "serial1", "shell", "wm", "size"}
	if !reflect.DeepEqual(args, want) {
		t.Fatalf("BuildAdbArgs args = %v; want %v", args, want)
	}
	if display != "adb -s serial1 shell wm size" {
		t.Fatalf("BuildAdbArgs display = %q", display)
	}
}

func TestBuildAdbArgs_KeepsExistingSerial(t *testing.T) {
	args, _ := BuildAdbArgs("adb -s other shell wm size", "serial1")
	want := []string{"-s", "other", "shell", "wm", "size"}
	if !reflect.DeepEqual(args, want) {
		t.Fatalf("BuildAdbArgs args = %v; want %v", args, want)
	}
}

func TestBuildAdbArgs_HostCommandsGetNoSerial(t *testing.T) {
	for _, line := range []string{
		"adb connect 192.168.1.100:10000",
		"adb disconnect",
		"adb devices",
		"adb kill-server",
	} {
		args, _ := BuildAdbArgs(line, "serial1")
		for _, arg := range args {
			if arg == "-s" {
				t.Fatalf("BuildAdbArgs(%q) injected -s: %v", line, args)
			}
		}
	}
}

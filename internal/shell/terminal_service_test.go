package shell

import (
	"ADBKit/internal/core"
	"reflect"
	"testing"
)

func TestTerminalBinaryName(t *testing.T) {
	if got := terminalBinaryName(ModeFastboot); got != core.BinaryNameFastboot {
		t.Fatalf("fastboot mode resolved binary %q, want %q", got, core.BinaryNameFastboot)
	}
	if got := terminalBinaryName(ModeShell); got != core.BinaryNameAdb {
		t.Fatalf("shell mode resolved binary %q, want %q", got, core.BinaryNameAdb)
	}
}

func TestBuildTerminalCommandArgs(t *testing.T) {
	tests := []struct {
		name   string
		mode   string
		serial string
		input  []string
		want   []string
	}{
		{
			name:   "fastboot targets selected device",
			mode:   ModeFastboot,
			serial: "FASTBOOT-001",
			input:  []string{"getvar", "all"},
			want:   []string{"-s", "FASTBOOT-001", "getvar", "all"},
		},
		{
			name:   "adb shell keeps shell subcommand",
			mode:   ModeShell,
			serial: "ADB-001",
			input:  []string{"getprop"},
			want:   []string{"-s", "ADB-001", "shell", "getprop"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := buildTerminalCommandArgs(tt.mode, tt.serial, tt.input); !reflect.DeepEqual(got, tt.want) {
				t.Fatalf("args = %#v, want %#v", got, tt.want)
			}
		})
	}
}

func TestSplitTerminalArgs(t *testing.T) {
	tests := []struct {
		name  string
		input string
		want  []string
	}{
		{
			name:  "plain words",
			input: "getprop ro.product.model",
			want:  []string{"getprop", "ro.product.model"},
		},
		{
			name:  "double-quoted command stays one arg",
			input: `adb shell "service call vivo_color_manager_service 7 i32 1"`,
			want:  []string{"adb", "shell", "service call vivo_color_manager_service 7 i32 1"},
		},
		{
			name:  "single quotes",
			input: "echo 'hello world'",
			want:  []string{"echo", "hello world"},
		},
		{
			name:  "windows path backslashes stay literal",
			input: `install C:\Users\me\app.apk`,
			want:  []string{"install", `C:\Users\me\app.apk`},
		},
		{
			name:  "quoted windows path with spaces",
			input: `install "C:\My Apps\app.apk"`,
			want:  []string{"install", `C:\My Apps\app.apk`},
		},
		{
			name:  "extra whitespace collapses",
			input: "  shell   dumpsys   power  ",
			want:  []string{"shell", "dumpsys", "power"},
		},
		{
			name:  "empty input",
			input: "   ",
			want:  nil,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := splitTerminalArgs(tt.input); !reflect.DeepEqual(got, tt.want) {
				t.Fatalf("args = %#v, want %#v", got, tt.want)
			}
		})
	}
}

func TestNormalizeTerminalArgs(t *testing.T) {
	tests := []struct {
		name  string
		mode  string
		input string
		want  []string
	}{
		{
			name:  "shell mode strips adb and shell",
			mode:  ModeShell,
			input: `adb shell "service call vivo_color_manager_service 7 i32 1"`,
			want:  []string{"service call vivo_color_manager_service 7 i32 1"},
		},
		{
			name:  "shell mode strips bare shell",
			mode:  ModeShell,
			input: "shell getprop",
			want:  []string{"getprop"},
		},
		{
			name:  "shell mode strips adb -s serial shell",
			mode:  ModeShell,
			input: "adb -s 192.168.1.100:10000 shell dumpsys power",
			want:  []string{"dumpsys", "power"},
		},
		{
			name:  "host mode strips adb only",
			mode:  ModeADBHost,
			input: "adb devices",
			want:  []string{"devices"},
		},
		{
			name:  "host mode keeps shell subcommand",
			mode:  ModeADBHost,
			input: "adb shell getprop",
			want:  []string{"shell", "getprop"},
		},
		{
			name:  "plain shell command untouched",
			mode:  ModeShell,
			input: "dumpsys SurfaceFlinger",
			want:  []string{"dumpsys", "SurfaceFlinger"},
		},
		{
			name:  "fastboot mode strips fastboot",
			mode:  ModeFastboot,
			input: "fastboot getvar all",
			want:  []string{"getvar", "all"},
		},
		{
			name:  "adb.exe with path stripped",
			mode:  ModeShell,
			input: `C:\platform-tools\adb.exe shell getprop`,
			want:  []string{"getprop"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := normalizeTerminalArgs(tt.mode, splitTerminalArgs(tt.input))
			if !reflect.DeepEqual(got, tt.want) {
				t.Fatalf("args = %#v, want %#v", got, tt.want)
			}
		})
	}
}

package device

import (
	"ADBKit/internal/core"
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestAutoPortForIP(t *testing.T) {
	cases := []struct {
		ip     string
		port   int
		wantOK bool
	}{
		{"192.168.1.100", 10000, true},
		{"192.168.1.101", 10001, true},
		{"192.168.1.102", 10002, true},
		{"10.0.0.1", 9901, true},
		{" 192.168.1.100 ", 10000, true},
		{"", 0, false},
		{"not-an-ip", 0, false},
		{"192.168.1", 0, false},
		{"::1", 0, false},
		{"192.168.1.256", 0, false},
	}
	for _, tc := range cases {
		port, ok := AutoPortForIP(tc.ip)
		if ok != tc.wantOK || (ok && port != tc.port) {
			t.Errorf("AutoPortForIP(%q) = %d, %v; want %d, %v", tc.ip, port, ok, tc.port, tc.wantOK)
		}
	}
}

func TestParseWlanIP(t *testing.T) {
	output := "3: wlan0    inet 192.168.1.100/24 brd 192.168.1.255 scope global wlan0\\       valid_lft forever preferred_lft forever"
	ip, ok := ParseWlanIP(output)
	if !ok || ip != "192.168.1.100" {
		t.Fatalf("ParseWlanIP = %q, %v; want 192.168.1.100, true", ip, ok)
	}

	if _, ok := ParseWlanIP(""); ok {
		t.Fatal("ParseWlanIP(\"\") should fail")
	}
	if _, ok := ParseWlanIP("3: wlan0    inet6 fe80::1/64 scope link"); ok {
		t.Fatal("ParseWlanIP should not match inet6")
	}
}

func newWirelessService(t *testing.T, adbPath string) *WirelessService {
	t.Helper()
	return NewWirelessService("", func() core.BinaryPaths {
		return core.BinaryPaths{Adb: adbPath}
	})
}

func TestConnectAutoPort_RejectsInvalidIP(t *testing.T) {
	svc := newWirelessService(t, "adb")
	if _, err := svc.ConnectAutoPort(context.Background(), "serial", "bogus"); err == nil {
		t.Fatal("expected error for invalid IP")
	}
}

// TestConnectAutoPort_SucceedsOnSecondPort drives the rotation with a fake
// adb: get-state reports "offline" for the base port and "device" for the
// next one.
func TestConnectAutoPort_SucceedsOnSecondPort(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	logPath := filepath.Join(dir, "calls.log")
	script := `#!/bin/sh
echo "$@" >> "` + logPath + `"
case "$*" in
  *get-state*)
    case "$2" in
      *:10001) echo "device" ;;
      *) echo "offline" ;;
    esac
    ;;
  *connect*) echo "connected" ;;
  *tcpip*) echo "restarting in TCP mode" ;;
esac
exit 0
`
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newWirelessService(t, adbPath)
	result, err := svc.ConnectAutoPort(context.Background(), "usbserial", "192.168.1.100")
	if err != nil {
		t.Fatalf("ConnectAutoPort failed: %v", err)
	}
	if result.Port != 10001 || result.Address != "192.168.1.100:10001" || result.Attempts != 2 {
		t.Fatalf("unexpected result: %+v", result)
	}

	log, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatalf("read call log: %v", err)
	}
	calls := string(log)
	for _, want := range []string{
		"-s usbserial tcpip 10000",
		"connect 192.168.1.100:10000",
		"-s 192.168.1.100:10000 get-state",
		"-s usbserial tcpip 10001",
		"connect 192.168.1.100:10001",
		"-s 192.168.1.100:10001 get-state",
	} {
		if !strings.Contains(calls, want) {
			t.Errorf("missing call %q in log:\n%s", want, calls)
		}
	}
}

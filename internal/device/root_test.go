package device

import (
	"ADBKit/internal/core"
	"context"
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestParseIdRooted(t *testing.T) {
	if !ParseIdRooted("uid=0(root) gid=0(root) groups=0(root) context=u:r:su:s0\n") {
		t.Fatal("uid=0(root) should be rooted")
	}
	if !ParseIdRooted("uid=0 gid=0\n") {
		t.Fatal("uid=0 with space should be rooted")
	}
	if ParseIdRooted("uid=2000(shell) gid=2000(shell) groups=2000(shell)\n") {
		t.Fatal("uid=2000(shell) should not be rooted")
	}
	if ParseIdRooted("uid=1000(system) gid=1000(system)\n") {
		t.Fatal("uid=1000 should not be rooted")
	}
	if ParseIdRooted("") {
		t.Fatal("empty output should not be rooted")
	}
	if ParseIdRooted("/system/bin/sh: su: not found\n") {
		t.Fatal("su missing should not be rooted")
	}
}

func newRootService(t *testing.T, adbPath string) *Service {
	t.Helper()
	return NewService("", func() core.BinaryPaths {
		return core.BinaryPaths{Adb: adbPath}
	})
}

func writeFakeAdb(t *testing.T, script string) string {
	t.Helper()
	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}
	return adbPath
}

func TestGetRootStatus_ShellIsRoot(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	adbPath := writeFakeAdb(t, "#!/bin/sh\necho \"uid=0(root) gid=0(root) groups=0(root)\"\n")
	svc := newRootService(t, adbPath)
	status, err := svc.GetRootStatus(context.Background(), "serial")
	if err != nil {
		t.Fatalf("GetRootStatus failed: %v", err)
	}
	if !status.Rooted || status.Source != "shell" {
		t.Fatalf("status = %+v; want rooted via shell", status)
	}
}

func TestGetRootStatus_SuFallback(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	script := `#!/bin/sh
case "$*" in
  *"su -c id"*) echo "uid=0(root) gid=0(root) groups=0(root)" ;;
  *) echo "uid=2000(shell) gid=2000(shell) groups=2000(shell)" ;;
esac
`
	adbPath := writeFakeAdb(t, script)
	svc := newRootService(t, adbPath)
	status, err := svc.GetRootStatus(context.Background(), "serial")
	if err != nil {
		t.Fatalf("GetRootStatus failed: %v", err)
	}
	if !status.Rooted || status.Source != "su" {
		t.Fatalf("status = %+v; want rooted via su", status)
	}
}

func TestGetRootStatus_NotRooted(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	script := `#!/bin/sh
case "$*" in
  *"su -c id"*) echo "/system/bin/sh: su: not found" >&2; exit 127 ;;
  *) echo "uid=2000(shell) gid=2000(shell) groups=2000(shell)" ;;
esac
`
	adbPath := writeFakeAdb(t, script)
	svc := newRootService(t, adbPath)
	status, err := svc.GetRootStatus(context.Background(), "serial")
	if err != nil {
		t.Fatalf("GetRootStatus failed: %v", err)
	}
	if status.Rooted || status.Source != "" {
		t.Fatalf("status = %+v; want not rooted", status)
	}
}

func TestVivoRoot_ReturnsOutput(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	dir := t.TempDir()
	adbPath := filepath.Join(dir, "adb")
	logPath := filepath.Join(dir, "calls.log")
	script := "#!/bin/sh\necho \"$@\" >> \"" + logPath + "\"\necho \"already root\"\n"
	if err := os.WriteFile(adbPath, []byte(script), 0o755); err != nil {
		t.Fatalf("write fake adb: %v", err)
	}

	svc := newRootService(t, adbPath)
	output, err := svc.VivoRoot(context.Background(), "192.168.1.100:10000")
	if err != nil {
		t.Fatalf("VivoRoot failed: %v", err)
	}
	if output != "already root" {
		t.Fatalf("output = %q; want %q", output, "already root")
	}

	log, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatalf("read call log: %v", err)
	}
	if string(log) != "-s 192.168.1.100:10000 vivoroot\n" {
		t.Fatalf("calls = %q; want vivoroot with -s serial", string(log))
	}
}

func TestVivoRoot_FailureSurfacesOutput(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake adb is POSIX only")
	}

	adbPath := writeFakeAdb(t, "#!/bin/sh\necho \"adb: unknown command vivoroot\" >&2\nexit 1\n")
	svc := newRootService(t, adbPath)
	if _, err := svc.VivoRoot(context.Background(), "serial"); err == nil {
		t.Fatal("expected error when vivoroot exits non-zero")
	}
}

func TestExtractRootStatus_PropsFallback(t *testing.T) {
	if got := extractRootStatus(map[string]string{"ro.secure": "0"}); got != "Yes" {
		t.Fatalf("ro.secure=0 → %q; want Yes", got)
	}
	if got := extractRootStatus(map[string]string{"ro.debuggable": "1"}); got != "Yes" {
		t.Fatalf("ro.debuggable=1 → %q; want Yes", got)
	}
	if got := extractRootStatus(map[string]string{"ro.build.tags": "test-keys"}); got != "Yes" {
		t.Fatalf("test-keys → %q; want Yes", got)
	}
	if got := extractRootStatus(map[string]string{"ro.secure": "1", "ro.debuggable": "0", "ro.build.tags": "release-keys"}); got != "No" {
		t.Fatalf("stock props → %q; want No", got)
	}
	if got := extractRootStatus(map[string]string{}); got != "No" {
		t.Fatalf("empty props → %q; want No", got)
	}
}

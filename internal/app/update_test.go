package app

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"runtime"
	"strings"
	"testing"
)

func TestCompareVersions(t *testing.T) {
	cases := []struct {
		a, b string
		want int
	}{
		{"v3.4", "2.2.0", 1},
		{"3.5.0", "3.5.0", 0},
		{"v2.2.0", "2.2.0", 0},
		{"v2.2.1", "2.2.0", 1},
		{"v3.4.1", "v3.4", 1},
		{"v3.4", "v3.4.1", -1},
		{"v3.5.0-beta.1", "3.5.0", -1},
		{"v3.5.0", "3.5.0-beta.1", 1},
		{"v10.0.0", "v9.9.9", 1},
	}
	for _, c := range cases {
		got, err := compareVersions(c.a, c.b)
		if err != nil {
			t.Fatalf("compareVersions(%q, %q) error: %v", c.a, c.b, err)
		}
		if got != c.want {
			t.Errorf("compareVersions(%q, %q) = %d, want %d", c.a, c.b, got, c.want)
		}
	}
	for _, bad := range []string{"", "v", "x.y.z", "1.2.3.4", "1.-2"} {
		if _, err := compareVersions(bad, "1.0.0"); err == nil {
			t.Errorf("compareVersions(%q, ...) should error", bad)
		}
	}
}

func TestIsInstallerAsset(t *testing.T) {
	yes := []string{"ADBKit-v3.4-Setup.exe", "ADBKit-amd64-installer.exe", "adbkit-ARM64-INSTALLER.EXE"}
	no := []string{"ADBKit-v3.4-portable.zip", "ADBKit-v3.4-Setup.msi", "checksums.txt", "setup.exe.bak"}
	for _, name := range yes {
		if !isInstallerAsset(name) {
			t.Errorf("isInstallerAsset(%q) = false, want true", name)
		}
	}
	for _, name := range no {
		if isInstallerAsset(name) {
			t.Errorf("isInstallerAsset(%q) = true, want false", name)
		}
	}
}

func releaseServer(t *testing.T, body string, status int) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		fmt.Fprint(w, body)
	}))
	t.Cleanup(srv.Close)
	return srv
}

func TestCheckForUpdate(t *testing.T) {
	oldURL := releaseAPIURL
	oldWeb := releaseWebBaseURL
	defer func() { releaseAPIURL = oldURL; releaseWebBaseURL = oldWeb }()
	// Web fallback pointed at a dead local server so API error cases
	// stay errors instead of hitting real github.com.
	dead := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNotFound)
	}))
	t.Cleanup(dead.Close)
	releaseWebBaseURL = dead.URL
	app := &App{}

	// v99.0 stays newer than any real appVersion, including release
	// builds where CI stamps the tag into appVersion.
	newer := `{"tag_name":"v99.0","body":"## Notes\n- faster","assets":[
		{"name":"ADBKit-v99.0-portable.zip","browser_download_url":"https://example.invalid/p.zip","size":123},
		{"name":"ADBKit-v99.0-Setup.exe","browser_download_url":"https://github.com/x/y/releases/download/v99.0/ADBKit-v99.0-Setup.exe","size":19097898}]}`
	releaseAPIURL = releaseServer(t, newer, http.StatusOK).URL
	info, err := app.CheckForUpdate()
	if err != nil {
		t.Fatalf("CheckForUpdate error: %v", err)
	}
	if !info.Available || info.LatestVersion != "99.0" || info.CurrentVersion != appVersion {
		t.Errorf("unexpected info: %+v", info)
	}
	if info.AssetName != "ADBKit-v99.0-Setup.exe" || info.AssetSize != 19097898 {
		t.Errorf("unexpected asset: %+v", info)
	}
	if !strings.Contains(info.ReleaseNotes, "faster") {
		t.Errorf("release notes missing: %q", info.ReleaseNotes)
	}

	same := fmt.Sprintf(`{"tag_name":"v%s","body":"","assets":[]}`, appVersion)
	releaseAPIURL = releaseServer(t, same, http.StatusOK).URL
	info, err = app.CheckForUpdate()
	if err != nil {
		t.Fatalf("CheckForUpdate (same version) error: %v", err)
	}
	if info.Available {
		t.Errorf("same version should not be available: %+v", info)
	}

	noInstaller := `{"tag_name":"v99.0","body":"","assets":[{"name":"app.zip","browser_download_url":"https://example.invalid/a.zip","size":1}]}`
	releaseAPIURL = releaseServer(t, noInstaller, http.StatusOK).URL
	if _, err := app.CheckForUpdate(); err == nil {
		t.Error("newer release without an installer asset should error")
	}

	releaseAPIURL = releaseServer(t, `{"message":"rate limited"}`, http.StatusForbidden).URL
	if _, err := app.CheckForUpdate(); err == nil || !strings.Contains(err.Error(), "rate limit") {
		t.Errorf("403 should be a rate-limit error, got %v", err)
	}

	releaseAPIURL = releaseServer(t, `oops`, http.StatusInternalServerError).URL
	if _, err := app.CheckForUpdate(); err == nil {
		t.Error("500 should error")
	}
}

func fakeInstaller(t *testing.T, size int, withMarker bool) []byte {
	t.Helper()
	data := make([]byte, size)
	data[0] = 'M'
	data[1] = 'Z'
	if withMarker {
		copy(data[100:], []byte("NullsoftInst"))
	}
	return data
}

func TestDownloadInstaller(t *testing.T) {
	data := fakeInstaller(t, 4096, true)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Write(data)
	}))
	defer srv.Close()

	path, err := downloadInstaller(srv.URL+"/ADBKit-v9.9.9-Setup.exe", int64(len(data)))
	if err != nil {
		t.Fatalf("downloadInstaller error: %v", err)
	}
	defer os.Remove(path)
	got, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != len(data) || got[0] != 'M' {
		t.Errorf("downloaded file mismatch: %d bytes", len(got))
	}

	if _, err := downloadInstaller(srv.URL+"/x.exe", int64(len(data)+1)); err == nil {
		t.Error("size mismatch should error")
	}

	noMagic := fakeInstaller(t, 4096, true)
	noMagic[0], noMagic[1] = 'X', 'X'
	srv2 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write(noMagic)
	}))
	defer srv2.Close()
	if _, err := downloadInstaller(srv2.URL+"/x.exe", int64(len(noMagic))); err == nil {
		t.Error("missing MZ header should error")
	}

	noMarker := fakeInstaller(t, 4096, false)
	srv3 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write(noMarker)
	}))
	defer srv3.Close()
	if _, err := downloadInstaller(srv3.URL+"/x.exe", int64(len(noMarker))); err == nil {
		t.Error("missing NSIS marker should error")
	}
}

func TestDownloadAndInstallUpdateValidation(t *testing.T) {
	app := &App{}
	if err := app.DownloadAndInstallUpdate("http://example.com/x.exe", 100); err == nil {
		t.Error("http URL should be rejected")
	}
	if err := app.DownloadAndInstallUpdate("https://example.com/x.exe", 100); err == nil {
		t.Error("non-GitHub host should be rejected")
	}
	if err := app.DownloadAndInstallUpdate("https://github.com/x/y.exe", 0); err == nil {
		t.Error("non-positive size should be rejected")
	}
	// On non-Windows the platform install is unsupported; the validation
	// above must run first, and a well-formed call reaches the platform
	// error. On Windows it would really download, so stop here.
	if runtime.GOOS == "windows" {
		return
	}
	err := app.DownloadAndInstallUpdate("https://github.com/x/y.exe", 100)
	if err == nil || !strings.Contains(err.Error(), "only supported on Windows") {
		t.Errorf("expected Windows-only error, got %v", err)
	}
}

func TestParseWindowsProxyServer(t *testing.T) {
	cases := map[string]string{
		"":                                            "",
		"127.0.0.1:7890":                              "127.0.0.1:7890",
		"http=127.0.0.1:7890;https=127.0.0.1:7891":   "127.0.0.1:7891",
		"http=127.0.0.1:7890;ftp=127.0.0.1:21":       "127.0.0.1:7890",
		"socks=127.0.0.1:7892":                        "",
		" https=10.0.0.1:8080 ; http=10.0.0.1:8081 ": "10.0.0.1:8080",
	}
	for in, want := range cases {
		if got := parseWindowsProxyServer(in); got != want {
			t.Errorf("parseWindowsProxyServer(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestProxyBypassed(t *testing.T) {
	override := "localhost;127.*;10.*;172.16.*;192.168.*;<local>"
	if proxyBypassed("api.github.com", override) {
		t.Error("github must not be bypassed")
	}
	if !proxyBypassed("localhost", override) {
		t.Error("localhost should be bypassed")
	}
	if !proxyBypassed("printer", override) {
		t.Error("dotless host should match <local>")
	}
	if !proxyBypassed("nas.home", "*.home") {
		t.Error("wildcard suffix should match")
	}
}

func TestCheckForUpdateWebFallback(t *testing.T) {
	oldURL := releaseAPIURL
	oldWeb := releaseWebBaseURL
	defer func() { releaseAPIURL = oldURL; releaseWebBaseURL = oldWeb }()

	// API blocked, github.com works: latest redirects to the tag and the
	// installer HEAD reports its size.
	web := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/releases/latest":
			w.Header().Set("Location", "https://github.com/zhengyu0715-maker/ADBKit/releases/tag/v99.0")
			w.WriteHeader(http.StatusFound)
		case "/releases/download/v99.0/ADBKit-v99.0-Setup.exe":
			w.Header().Set("Content-Length", "12345678")
			w.WriteHeader(http.StatusOK)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(web.Close)
	releaseWebBaseURL = web.URL
	releaseAPIURL = releaseServer(t, `{"message":"blocked"}`, http.StatusForbidden).URL

	info, err := (&App{}).CheckForUpdate()
	if err != nil {
		t.Fatalf("web fallback error: %v", err)
	}
	if !info.Available || info.LatestVersion != "99.0" {
		t.Errorf("unexpected info: %+v", info)
	}
	if info.AssetName != "ADBKit-v99.0-Setup.exe" || info.AssetSize != 12345678 {
		t.Errorf("unexpected asset: %+v", info)
	}
	if !strings.HasSuffix(info.DownloadURL, "/releases/download/v99.0/ADBKit-v99.0-Setup.exe") {
		t.Errorf("unexpected download URL: %s", info.DownloadURL)
	}
}

func TestParseTagFromReleaseLocation(t *testing.T) {
	cases := map[string]string{
		"https://github.com/o/r/releases/tag/v3.6.0": "3.6.0",
		"https://github.com/o/r/releases/tag/3.6.0":  "3.6.0",
		"https://github.com/o/r/releases/latest":     "",
		"":                                           "",
	}
	for in, want := range cases {
		if got := parseTagFromReleaseLocation(in); got != want {
			t.Errorf("parseTagFromReleaseLocation(%q) = %q, want %q", in, got, want)
		}
	}
}

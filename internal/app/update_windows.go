//go:build windows

package app

import (
	"fmt"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"time"

	"github.com/wailsapp/wails/v3/pkg/application"
	"golang.org/x/sys/windows/registry"
)

// updateTransport (Windows): honour the system proxy from Internet
// Settings, the one Clash & friends toggle. Environment variables win
// when set (Go's default behaviour); with no system proxy configured
// the transport connects directly, exactly as before.
func updateTransport() http.RoundTripper {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	if os.Getenv("HTTPS_PROXY") != "" || os.Getenv("https_proxy") != "" ||
		os.Getenv("HTTP_PROXY") != "" || os.Getenv("http_proxy") != "" {
		return transport // ProxyFromEnvironment, the clone's default
	}
	proxyAddr, override := readSystemProxy()
	if proxyAddr == "" {
		transport.Proxy = nil
		return transport
	}
	proxyURL := &url.URL{Scheme: "http", Host: proxyAddr}
	transport.Proxy = func(req *http.Request) (*url.URL, error) {
		if proxyBypassed(req.URL.Hostname(), override) {
			return nil, nil
		}
		return proxyURL, nil
	}
	return transport
}

func readSystemProxy() (addr, override string) {
	key, err := registry.OpenKey(registry.CURRENT_USER,
		`Software\Microsoft\Windows\CurrentVersion\Internet Settings`,
		registry.QUERY_VALUE)
	if err != nil {
		return "", ""
	}
	defer key.Close()
	enabled, _, err := key.GetIntegerValue("ProxyEnable")
	if err != nil || enabled == 0 {
		return "", ""
	}
	server, _, err := key.GetStringValue("ProxyServer")
	if err != nil {
		return "", ""
	}
	override, _, _ = key.GetStringValue("ProxyOverride")
	return parseWindowsProxyServer(server), override
}

// installUpdate (Windows): download and verify the installer, launch it
// silently, then quit the app so the installer can replace the running
// executable. The installer relaunches the app when a silent install
// finishes (see build/windows/nsis/project.nsi). The quit is delayed so the
// binding call can return first and the UI can show "installer started".
func installUpdate(downloadURL string, expectedSize int64) error {
	path, err := downloadInstaller(downloadURL, expectedSize)
	if err != nil {
		return err
	}
	cmd := exec.Command(path, "/S")
	if err := cmd.Start(); err != nil {
		os.Remove(path)
		return fmt.Errorf("starting installer: %w", err)
	}
	go func() {
		time.Sleep(1500 * time.Millisecond)
		application.Get().Quit()
	}()
	return nil
}

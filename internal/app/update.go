package app

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"runtime"
	"strconv"
	"strings"
	"time"
)

// Online update (F3, v3.5.0): installer version only, manual check only.
// No startup auto-check, no portable update. CheckForUpdate asks the GitHub
// Releases API for the latest release; DownloadAndInstallUpdate downloads
// the installer asset, verifies it, launches it silently and quits the app
// so the installer can replace the running executable. The installer
// relaunches the app when a silent install finishes (see
// build/windows/nsis/project.nsi). GitHub unreachable -> error, never a
// startup block (the check is only ever called from the manual button).

const githubOwner = "zhengyu0715-maker"
const githubRepo = "ADBKit"

// releaseAPIURL is a variable so tests can point it at a local server.
var releaseAPIURL = "https://api.github.com/repos/" + githubOwner + "/" + githubRepo + "/releases/latest"

// releaseWebBaseURL is the github.com (not api.github.com) repo base.
// Company networks often cut api.github.com while github.com stays
// reachable (2026-12-16), so the update check falls back to the web
// redirect: GET <base>/releases/latest 302s to .../releases/tag/vX.Y.Z,
// and the installer asset name/URL follow a fixed pattern.
var releaseWebBaseURL = "https://github.com/" + githubOwner + "/" + githubRepo

// updateHTTPClient is built per check so a proxy toggled while the app
// runs is picked up. The transport honours the Windows system proxy
// (see update_windows.go): Go's default client only reads proxy
// environment variables, so on a machine where Clash & friends set the
// system proxy, the update check used to bypass it, connect to GitHub
// directly and get reset (2026-12-14).
func newUpdateHTTPClient(timeout time.Duration) *http.Client {
	return &http.Client{Timeout: timeout, Transport: updateTransport()}
}

// parseWindowsProxyServer extracts the proxy for https requests from the
// Internet Settings ProxyServer value: either a bare "host:port" used
// for every scheme, or "http=host:port;https=host:port;ftp=..." pairs.
// Returns "" when no usable proxy is configured.
func parseWindowsProxyServer(value string) string {
	value = strings.TrimSpace(value)
	if value == "" {
		return ""
	}
	if !strings.Contains(value, "=") {
		return value
	}
	var fallback string
	for _, part := range strings.Split(value, ";") {
		scheme, addr, ok := strings.Cut(strings.TrimSpace(part), "=")
		if !ok || addr == "" {
			continue
		}
		switch strings.ToLower(scheme) {
		case "https":
			return addr
		case "http":
			fallback = addr
		}
	}
	return fallback
}

// proxyBypassed reports whether host matches the Internet Settings
// ProxyOverride list (";"-separated suffixes, "*" wildcards, "<local>"
// for dotless hostnames). Deliberately simple: update traffic only ever
// goes to GitHub hosts, which are never on a sane bypass list.
func proxyBypassed(host, override string) bool {
	host = strings.ToLower(host)
	for _, entry := range strings.Split(override, ";") {
		entry = strings.ToLower(strings.TrimSpace(entry))
		if entry == "" {
			continue
		}
		if entry == "<local>" {
			if !strings.Contains(host, ".") {
				return true
			}
			continue
		}
		entry = strings.TrimPrefix(entry, "*.")
		entry = strings.TrimPrefix(entry, "*")
		if host == entry || strings.HasSuffix(host, "."+entry) {
			return true
		}
	}
	return false
}

// UpdateInfo is what the Settings About panel shows.
type UpdateInfo struct {
	Available        bool   `json:"available"`
	CurrentVersion   string `json:"currentVersion"`
	LatestVersion    string `json:"latestVersion"`
	ReleaseNotes     string `json:"releaseNotes"`
	DownloadURL      string `json:"downloadUrl"`
	AssetName        string `json:"assetName"`
	AssetSize        int64  `json:"assetSize"`
	InstallSupported bool   `json:"installSupported"`
}

type githubRelease struct {
	TagName string `json:"tag_name"`
	Body    string `json:"body"`
	Assets  []struct {
		Name               string `json:"name"`
		BrowserDownloadURL string `json:"browser_download_url"`
		Size               int64  `json:"size"`
	} `json:"assets"`
}

// parseVersion splits "v3.4.1-beta.1" into numeric segments and a pre-release
// label. One to three numeric segments are accepted ("3.4" == "3.4.0").
func parseVersion(s string) (segments []int, pre string, err error) {
	s = strings.TrimSpace(s)
	s = strings.TrimPrefix(s, "v")
	s = strings.TrimPrefix(s, "V")
	if i := strings.Index(s, "-"); i >= 0 {
		pre = s[i+1:]
		s = s[:i]
	}
	if i := strings.Index(s, "+"); i >= 0 {
		s = s[:i]
	}
	if s == "" {
		return nil, "", errors.New("empty version")
	}
	parts := strings.Split(s, ".")
	if len(parts) > 3 {
		return nil, "", fmt.Errorf("too many version segments in %q", s)
	}
	for _, p := range parts {
		n, err := strconv.Atoi(p)
		if err != nil || n < 0 {
			return nil, "", fmt.Errorf("invalid version segment %q", p)
		}
		segments = append(segments, n)
	}
	return segments, pre, nil
}

// compareVersions returns -1, 0 or 1. Missing segments count as 0; a release
// beats a pre-release of the same number.
func compareVersions(a, b string) (int, error) {
	as, apre, err := parseVersion(a)
	if err != nil {
		return 0, err
	}
	bs, bpre, err := parseVersion(b)
	if err != nil {
		return 0, err
	}
	for i := 0; i < 3; i++ {
		var av, bv int
		if i < len(as) {
			av = as[i]
		}
		if i < len(bs) {
			bv = bs[i]
		}
		if av != bv {
			if av < bv {
				return -1, nil
			}
			return 1, nil
		}
	}
	switch {
	case apre == bpre:
		return 0, nil
	case apre == "":
		return 1, nil
	case bpre == "":
		return -1, nil
	case apre < bpre:
		return -1, nil
	default:
		return 1, nil
	}
}

// isInstallerAsset matches the installer asset of a release: the file the
// user publishes is named ADBKit-vX.Y-Setup.exe (v3.4 convention); the CI
// default is *-installer.exe. Anything else (portable zip, checksums) is
// not an installer.
func isInstallerAsset(name string) bool {
	lower := strings.ToLower(name)
	if !strings.HasSuffix(lower, ".exe") {
		return false
	}
	return strings.Contains(lower, "setup") || strings.Contains(lower, "installer")
}

func (a *App) CheckForUpdate() (*UpdateInfo, error) {
	info, err := checkForUpdateViaAPI()
	if err == nil {
		return info, nil
	}
	// api.github.com unreachable/blocked (company PC, 2026-12-16): retry
	// over github.com only. If that also fails, report the API error,
	// which is the more specific one.
	if webInfo, webErr := checkForUpdateViaWeb(); webErr == nil {
		return webInfo, nil
	}
	return nil, err
}

func checkForUpdateViaAPI() (*UpdateInfo, error) {
	req, err := http.NewRequest(http.MethodGet, releaseAPIURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "ADBKit/"+appVersion)
	resp, err := newUpdateHTTPClient(15 * time.Second).Do(req)
	if err != nil {
		return nil, fmt.Errorf("checking for updates: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusForbidden || resp.StatusCode == http.StatusTooManyRequests {
		return nil, errors.New("GitHub API rate limit reached; try again later")
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GitHub API returned %s", resp.Status)
	}
	var rel githubRelease
	if err := json.NewDecoder(io.LimitReader(resp.Body, 2<<20)).Decode(&rel); err != nil {
		return nil, fmt.Errorf("reading GitHub release: %w", err)
	}
	latest := strings.TrimPrefix(strings.TrimPrefix(strings.TrimSpace(rel.TagName), "v"), "V")
	if latest == "" {
		return nil, errors.New("latest release has no version tag")
	}
	cmp, err := compareVersions(latest, appVersion)
	if err != nil {
		return nil, fmt.Errorf("cannot compare versions: %w", err)
	}
	info := &UpdateInfo{
		Available:        cmp > 0,
		CurrentVersion:   appVersion,
		LatestVersion:    latest,
		ReleaseNotes:     rel.Body,
		InstallSupported: runtime.GOOS == "windows",
	}
	if !info.Available {
		return info, nil
	}
	for i := range rel.Assets {
		if isInstallerAsset(rel.Assets[i].Name) {
			info.DownloadURL = rel.Assets[i].BrowserDownloadURL
			info.AssetName = rel.Assets[i].Name
			info.AssetSize = rel.Assets[i].Size
			break
		}
	}
	if info.DownloadURL == "" {
		return nil, errors.New("latest release has no installer to download")
	}
	return info, nil
}

// checkForUpdateViaWeb reads the latest tag from the github.com redirect
// and constructs the installer URL from the fixed release asset pattern
// (ADBKit-vX.Y.Z-Setup.exe). Asset size comes from a HEAD request so the
// download verification keeps its exact-size check.
func checkForUpdateViaWeb() (*UpdateInfo, error) {
	client := newUpdateHTTPClient(15 * time.Second)
	client.CheckRedirect = func(req *http.Request, via []*http.Request) error {
		return http.ErrUseLastResponse
	}
	req, err := http.NewRequest(http.MethodGet, releaseWebBaseURL+"/releases/latest", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "ADBKit/"+appVersion)
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("checking for updates via github.com: %w", err)
	}
	defer resp.Body.Close()
	latest := parseTagFromReleaseLocation(resp.Header.Get("Location"))
	if latest == "" {
		return nil, fmt.Errorf("github.com latest release redirect missing tag (status %s)", resp.Status)
	}
	cmp, err := compareVersions(latest, appVersion)
	if err != nil {
		return nil, fmt.Errorf("cannot compare versions: %w", err)
	}
	info := &UpdateInfo{
		Available:        cmp > 0,
		CurrentVersion:   appVersion,
		LatestVersion:    latest,
		InstallSupported: runtime.GOOS == "windows",
	}
	if !info.Available {
		return info, nil
	}
	info.AssetName = "ADBKit-v" + latest + "-Setup.exe"
	info.DownloadURL = releaseWebBaseURL + "/releases/download/v" + latest + "/" + info.AssetName
	size, err := headAssetSize(info.DownloadURL)
	if err != nil {
		return nil, err
	}
	info.AssetSize = size
	return info, nil
}

// parseTagFromReleaseLocation extracts "3.6.0" from a redirect Location
// like https://github.com/owner/repo/releases/tag/v3.6.0.
func parseTagFromReleaseLocation(location string) string {
	u, err := url.Parse(location)
	if err != nil {
		return ""
	}
	parts := strings.Split(strings.Trim(u.Path, "/"), "/")
	for i, part := range parts {
		if part == "tag" && i+1 < len(parts) {
			return strings.TrimPrefix(strings.TrimPrefix(parts[i+1], "v"), "V")
		}
	}
	return ""
}

func headAssetSize(downloadURL string) (int64, error) {
	req, err := http.NewRequest(http.MethodHead, downloadURL, nil)
	if err != nil {
		return 0, err
	}
	req.Header.Set("User-Agent", "ADBKit/"+appVersion)
	resp, err := newUpdateHTTPClient(30 * time.Second).Do(req)
	if err != nil {
		return 0, fmt.Errorf("checking installer size: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK || resp.ContentLength <= 0 {
		return 0, fmt.Errorf("installer not found at %s (status %s)", downloadURL, resp.Status)
	}
	return resp.ContentLength, nil
}

var allowedDownloadHosts = map[string]bool{
	"github.com":                          true,
	"objects.githubusercontent.com":       true,
	"release-assets.githubusercontent.com": true,
}

// DownloadAndInstallUpdate downloads the installer from the URL returned by
// CheckForUpdate, verifies it, launches it silently and quits the app.
// The URL is validated: only GitHub download hosts, https only.
func (a *App) DownloadAndInstallUpdate(downloadURL string, expectedSize int64) error {
	u, err := url.Parse(downloadURL)
	if err != nil {
		return fmt.Errorf("invalid download URL: %w", err)
	}
	if u.Scheme != "https" || !allowedDownloadHosts[strings.ToLower(u.Hostname())] {
		return fmt.Errorf("download host %q is not allowed", u.Hostname())
	}
	if expectedSize <= 0 {
		return errors.New("invalid expected download size")
	}
	return installUpdate(downloadURL, expectedSize)
}

// downloadInstaller fetches the installer into a temp file and verifies it:
// byte size against the release asset metadata, MZ magic, and the NSIS
// "NullsoftInst" marker. No published checksums exist for ADBKit releases,
// so size + magic + marker is the integrity check.
func downloadInstaller(downloadURL string, expectedSize int64) (string, error) {
	client := &http.Client{
		Timeout:   10 * time.Minute,
		Transport: updateTransport(),
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 10 {
				return errors.New("too many redirects")
			}
			if !allowedDownloadHosts[strings.ToLower(req.URL.Hostname())] {
				return fmt.Errorf("redirect to host %q is not allowed", req.URL.Hostname())
			}
			return nil
		},
	}
	req, err := http.NewRequest(http.MethodGet, downloadURL, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", "ADBKit/"+appVersion)
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("downloading update: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("download returned %s", resp.Status)
	}
	tmp, err := os.CreateTemp("", "ADBKit-update-*-installer.exe")
	if err != nil {
		return "", err
	}
	tmpPath := tmp.Name()
	written, copyErr := io.Copy(tmp, resp.Body)
	closeErr := tmp.Close()
	if copyErr != nil {
		os.Remove(tmpPath)
		return "", fmt.Errorf("downloading update: %w", copyErr)
	}
	if closeErr != nil {
		os.Remove(tmpPath)
		return "", closeErr
	}
	if written != expectedSize {
		os.Remove(tmpPath)
		return "", fmt.Errorf("download size mismatch: got %d bytes, expected %d", written, expectedSize)
	}
	data, err := os.ReadFile(tmpPath)
	if err != nil {
		os.Remove(tmpPath)
		return "", err
	}
	if len(data) < 2 || data[0] != 'M' || data[1] != 'Z' {
		os.Remove(tmpPath)
		return "", errors.New("downloaded file is not a Windows executable (missing MZ header)")
	}
	if !bytes.Contains(data, []byte("NullsoftInst")) {
		os.Remove(tmpPath)
		return "", errors.New("downloaded file is not an NSIS installer (missing NullsoftInst marker)")
	}
	return tmpPath, nil
}

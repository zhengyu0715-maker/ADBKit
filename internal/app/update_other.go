//go:build !windows

package app

import (
	"errors"
	"net/http"
)

// updateTransport (non-Windows): the default transport, which reads
// proxy environment variables. The system-proxy case only exists on
// Windows, where the installer build runs.
func updateTransport() http.RoundTripper {
	return http.DefaultTransport.(*http.Transport).Clone()
}

// installUpdate (non-Windows): the online updater only handles the Windows
// NSIS installer; other platforms get a clear error instead of a download
// that could never install.
func installUpdate(downloadURL string, expectedSize int64) error {
	return errors.New("online update is only supported on Windows (installer version)")
}

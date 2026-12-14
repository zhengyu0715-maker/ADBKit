//go:build !windows

package platform

// SystemPrefersDark off Windows: no cheap synchronous probe; the
// frontend resolves the "system" preference via matchMedia and the
// startup chrome defaults to dark (the app default).
func SystemPrefersDark() bool { return true }

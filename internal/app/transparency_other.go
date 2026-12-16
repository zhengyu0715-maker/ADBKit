//go:build !windows

package app

import "errors"

// Non-Windows has no EnableTransparency setting; report enabled so the
// frontend never applies the opaque fallback or shows the prompt.
func (a *App) SystemTransparencyEnabled() bool { return true }

func (a *App) EnableSystemTransparency() error {
	return errors.New("transparency effects setting is Windows-only")
}

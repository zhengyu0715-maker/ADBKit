//go:build windows

package app

import (
	"golang.org/x/sys/windows/registry"
)

// Windows transparency effects (v3.6.0): with EnableTransparency off, the
// liquid-glass controls lose their backdrop and readability drops. The app
// never changes the system setting on its own: the frontend applies an
// opaque fallback, and only an explicit user click calls
// EnableSystemTransparency.

const personalizeKey = `Software\Microsoft\Windows\CurrentVersion\Themes\Personalize`

// SystemTransparencyEnabled reports the EnableTransparency value.
// Missing value means Windows default (enabled).
func (a *App) SystemTransparencyEnabled() bool {
	key, err := registry.OpenKey(registry.CURRENT_USER, personalizeKey, registry.QUERY_VALUE)
	if err != nil {
		return true
	}
	defer key.Close()
	v, _, err := key.GetIntegerValue("EnableTransparency")
	if err != nil {
		return true
	}
	return v != 0
}

// EnableSystemTransparency turns transparency effects on. Only ever called
// from the user's explicit click on the in-app prompt.
func (a *App) EnableSystemTransparency() error {
	key, _, err := registry.CreateKey(registry.CURRENT_USER, personalizeKey, registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer key.Close()
	return key.SetDWordValue("EnableTransparency", 1)
}

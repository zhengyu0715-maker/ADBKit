//go:build windows

package platform

import "golang.org/x/sys/windows/registry"

// SystemPrefersDark reports the Windows app theme (Settings →
// Personalization → Colors → app mode): AppsUseLightTheme = 0 means
// dark. Used to resolve the "system" theme preference for the title bar
// and startup background before the frontend can report matchMedia.
// Any registry failure falls back to dark, the app default.
func SystemPrefersDark() bool {
	key, err := registry.OpenKey(
		registry.CURRENT_USER,
		`Software\Microsoft\Windows\CurrentVersion\Themes\Personalize`,
		registry.QUERY_VALUE,
	)
	if err != nil {
		return true
	}
	defer key.Close()
	light, _, err := key.GetIntegerValue("AppsUseLightTheme")
	if err != nil {
		return true
	}
	return light == 0
}

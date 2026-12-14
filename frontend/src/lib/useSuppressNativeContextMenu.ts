import { useEffect } from 'react'

/**
 * Suppress the WebView2 native context menu app-wide (2026-12-12,
 * audit #17): right-click should either open one of the app's own menus
 * (Files/Apps rows handle contextmenu themselves and stop propagation
 * by rendering their menu) or do nothing — never the browser menu with
 * Back/Reload/Inspect. Text fields keep the native menu so paste and
 * spellcheck stay available.
 */
export function useSuppressNativeContextMenu() {
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      const target = e.target
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      e.preventDefault()
    }
    document.addEventListener('contextmenu', onContextMenu)
    return () => document.removeEventListener('contextmenu', onContextMenu)
  }, [])
}

import '@testing-library/jest-dom/vitest'

// Polyfill for <dialog> in jsdom
if (typeof HTMLDialogElement !== 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const proto = HTMLDialogElement.prototype as any
  if (!proto.showModal) {
    proto.showModal = function () { this.open = true }
  }
  if (!proto.close) {
    proto.close = function () { this.open = false }
  }
}

// ResizeObserver is used by the liquid-glass action button (label sizing);
// jsdom does not provide it. A no-op observer is enough for tests: the
// callback never fires, so the label width stays at its initial value.
if (typeof ResizeObserver === 'undefined') {
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver
}

// Popover API: jsdom 31 has none, but the liquid-glass dialogs/menus
// render into the top layer via showPopover when it exists (and fall back
// to <body> without it, leaving the content hidden from testing-library's
// role queries). A minimal stateful polyfill is enough: show/hide track
// which elements are open, and :popover-open matches them.
if (typeof HTMLElement.prototype.showPopover !== 'function') {
  const openPopovers = new WeakSet<Element>()
  HTMLElement.prototype.showPopover = function () {
    openPopovers.add(this)
  }
  HTMLElement.prototype.hidePopover = function () {
    openPopovers.delete(this)
  }
  HTMLElement.prototype.togglePopover = function (force?: boolean) {
    const show = force ?? !openPopovers.has(this)
    if (show) openPopovers.add(this)
    else openPopovers.delete(this)
    return show
  }
  const origMatches = Element.prototype.matches
  Element.prototype.matches = function (this: Element, selector: string) {
    if (selector === ':popover-open') return openPopovers.has(this)
    return origMatches.call(this, selector)
  } as typeof Element.prototype.matches
  // jsdom's own default stylesheet hides [popover] unless it matches
  // :popover-open, and its selector engine never matches that pseudo-class,
  // so computed display stays none even for open popovers. An author rule
  // beats the UA rule; closed dialogs are not in the DOM, so nothing that
  // should stay hidden becomes visible.
  const popoverStyle = document.createElement('style')
  popoverStyle.textContent = '[popover] { display: block !important; }'
  document.head.appendChild(popoverStyle)
}

// jsdom has no Web Animations API; @ui-sdk's toast and presence code call
// el.getAnimations() during enter/leave. An empty list is the correct
// no-animation answer (and what a browser returns when nothing animates).
if (typeof Element.prototype.getAnimations !== 'function') {
  Element.prototype.getAnimations = function () { return [] as Animation[] }
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

Object.defineProperty(window, 'localStorage', {
  value: {
    store: new Map<string, string>(),
    getItem(key: string) { return this.store.get(key) ?? null },
    setItem(key: string, value: string) { this.store.set(key, value) },
    removeItem(key: string) { this.store.delete(key) },
    clear() { this.store.clear() },
  },
})

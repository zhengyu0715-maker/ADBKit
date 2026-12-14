import { GlassToaster } from '@/components/liquid-glass/glass-toast'

// Renders the liquid-glass toaster once, near the app root. gather defaults
// on: the page leans toward the toast as it arrives, then ripples.
export function ToastBridge() {
  return <GlassToaster />
}

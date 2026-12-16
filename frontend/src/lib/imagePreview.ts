// Image preview support classification, mirroring the backend
// (internal/file/preview.go ImagePreviewKind). HEIC/HEIF/AVIF cannot be
// decoded by the backend or WebView2, so the UI explains instead of
// showing a blank preview.
export type ImagePreviewKind = 'image' | 'svg' | 'heic' | ''

export function imagePreviewKind(name: string): ImagePreviewKind {
  const ext = name.toLowerCase().split('.').pop() ?? ''
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'ico'].includes(ext)) return 'image'
  if (ext === 'svg') return 'svg'
  if (['heic', 'heif', 'avif'].includes(ext)) return 'heic'
  return ''
}

export function isPreviewableImage(name: string): boolean {
  const kind = imagePreviewKind(name)
  return kind === 'image' || kind === 'svg'
}

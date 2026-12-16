import { useEffect, useState } from 'react'
import { IconPhoto } from '@tabler/icons-react'
import { loadThumbnail, thumbnailCache } from '@/lib/thumbnailLoader'

/** Fixed 40px square, cover-cropped centre: row height never changes. */
export function FileThumbnail({ path, name }: { path: string; name: string }) {
  const [url, setUrl] = useState<string | null>(() => thumbnailCache.get(path) ?? null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    if (!thumbnailCache.get(path)) {
      loadThumbnail(path)
        .then((u) => {
          if (alive) setUrl(u)
        })
        .catch(() => {
          if (alive) setFailed(true)
        })
    }
    return () => {
      alive = false
    }
  }, [path])

  if (failed || !url) {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-background-muted)]">
        <IconPhoto size={20} stroke={1.75} className="text-fuchsia-500" />
      </span>
    )
  }
  return (
    <img
      src={url}
      alt={name}
      loading="lazy"
      className="size-10 shrink-0 rounded-lg bg-[var(--color-background-muted)] object-cover"
    />
  )
}

import { readImagePreview } from '@/services/fileService'

// Thumbnail loader with a small concurrency cap and an in-memory cache:
// a DCIM folder must not fire 20 full reads at once, and scrolling back
// must not re-read. The backend pre-scales to 96px, so payloads are tiny.
export const thumbnailCache = new Map<string, string>()
const MAX_CONCURRENT = 4
let running = 0
const queue: Array<() => void> = []

function schedule<T>(task: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = () => {
      running++
      task()
        .then(resolve, reject)
        .finally(() => {
          running--
          queue.shift()?.()
        })
    }
    if (running < MAX_CONCURRENT) run()
    else queue.push(run)
  })
}

export function loadThumbnail(path: string): Promise<string> {
  const cached = thumbnailCache.get(path)
  if (cached) return Promise.resolve(cached)
  return schedule(() => readImagePreview(path, 96)).then((url) => {
    thumbnailCache.set(path, url)
    return url
  })
}

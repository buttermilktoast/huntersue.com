// Which picks this browser has opened, for the "new since your last visit" dots.

const PHOTO_HISTORY_KEY = "merryroll-demo-viewed-photos-v1"

/** First visit sets the baseline. After that, only opening a new pick marks it viewed. */
export function createPhotoHistory(picks, storageKey = PHOTO_HISTORY_KEY, getStorage = () => globalThis.localStorage) {
  const read = () => {
    try {
      const stored = JSON.parse(getStorage()?.getItem(storageKey) ?? 'null')
      if (Array.isArray(stored)) return new Set(stored.filter((key) => typeof key === 'string' && key))
    } catch { /* Unavailable or invalid history is treated like a first visit. */ }
    return null
  }
  const saved = read()
  const viewed = saved ?? new Set(picks.map((p) => p.viewKey).filter(Boolean))
  const write = () => {
    try {
      const keys = new Set([...(read() ?? []), ...viewed])
      getStorage()?.setItem(storageKey, JSON.stringify([...keys]))
    } catch { /* Keep the history for this visit even when storage is blocked. */ }
  }
  if (!saved && viewed.size) write()

  const isNew = (photo) => Boolean(photo.viewKey && !viewed.has(photo.viewKey))
  return {
    isNew,
    markViewed(photo) {
      if (!isNew(photo)) return false
      viewed.add(photo.viewKey)
      write()
      return true
    },
  }
}

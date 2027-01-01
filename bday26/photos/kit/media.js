// Photos and videos as one list (PROJECTS.md §4.1). A video pick's `url` and `thumb` are its still frame and
// `video` is its MP4 (at most 30 s, 720p), so anything that only knows photos still shows it. Scenes only
// ever draw stills; the MP4 loads when the lightbox opens it.

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-07-12T18:03:00-10:00" → that calendar day, local midnight. The time zone it was taken in wins. */
export function dayOf(takenAt) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(takenAt ?? ''))
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  return new Date(y, mo - 1, d)
}

/** The day a photo was taken. A photo without a date goes at the end of the year. Cached on the photo. */
export function dateReader(year) {
  return (p) => p.date || (p.date = dayOf(p.takenAt) ?? new Date(year, 11, 31))
}

/** "0:07", "0:30": a video's length for its badge. */
export function durationText(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** The full-size copy: the API's web copy, or a sample photo painted on a canvas. */
export const fullSrc = (p) => p.url || p.full || (p.full = p.source.toDataURL ? p.source.toDataURL("image/jpeg", 0.9) : p.source.src)
/** The quickest copy to show: the thumbnail when there is one. */
export const quickSrc = (p) => p.thumb || fullSrc(p)

/** What a screen reader calls a photo with no caption. */
export const mediaLabel = (p) => p.caption || p.place || (p.video ? "Video" : "Photo")

/** A card side or other picture given as a canvas, an image or a URL, as something an <img> can show. */
export function imageUrl(src) {
  if (!src) return ""
  if (typeof src === "string") return src
  if (src.toDataURL) return src.toDataURL("image/jpeg", 0.92)
  return src.currentSrc || src.src || ""
}

/** Width over height, from the API's numbers or the sample's canvas; null until it's known. */
export function aspectOf(p) {
  if (p.w > 0 && p.h > 0) return p.w / p.h
  const s = p.source
  if (s && (s.naturalWidth || s.width) && (s.naturalHeight || s.height)) return (s.naturalWidth || s.width) / (s.naturalHeight || s.height)
  return null
}

/** A round ▶ over a video's still frame, drawn on a canvas. */
export function drawPlay(c, x, y, r) {
  c.save()
  c.fillStyle = "rgba(0,0,0,0.45)"; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill()
  c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 2.5; c.stroke()
  c.fillStyle = "#fff"; c.beginPath()
  c.moveTo(x - r * 0.3, y - r * 0.45); c.lineTo(x + r * 0.5, y); c.lineTo(x - r * 0.3, y + r * 0.45); c.closePath(); c.fill()
  c.restore()
}

/** Warms full-size copies so the next photo opens at once. Resolves the URL, or null if it failed to load. */
export function createPreloader() {
  const loads = new Map()
  return (p) => {
    const u = fullSrc(p)
    if (!loads.has(u)) { const i = new Image(); i.src = u; loads.set(u, i.decode().then(() => u, () => null)) }
    return loads.get(u)
  }
}

// Touch handling every template shares, so each page feels the same under a thumb (PROJECTS.md §4.1).

/** How far a finger moves before a tap becomes a drag, in CSS pixels. */
export const SLOP = 10

/** Speed at the end of a drag, in px per ms, from its last few points ({ x, y, t }). */
export function velocity(trail) {
  const a = trail[0], b = trail.at(-1), dt = a && b ? b.t - a.t : 0
  return dt > 0 ? { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt } : { vx: 0, vy: 0 }
}

/** A quick throw in the direction it was dragged, even a short one. */
export const isFlick = (d, v, speed = 0.5) => Math.abs(v) > speed && Math.abs(d) > 20 && Math.sign(v) === Math.sign(d)

/**
 * One finger on `el`: a tap, or a drag that picks its axis ("x" or "y") once it has moved past SLOP.
 * Buttons and links inside keep their own taps (`ignore`). After a drag, the click it would end in is
 * swallowed, so letting go over a photo doesn't also open it.
 *
 * onStart(axis, e) · onMove({ dx, dy, axis }) · onEnd({ dx, dy, vx, vy, axis, cancelled })
 */
export function trackDrag(el, { onStart, onMove, onEnd, ignore = "button, a, input, select, textarea", signal } = {}) {
  let g = null, swallow = false
  el.addEventListener("pointerdown", (e) => {
    swallow = false
    if (g || (e.pointerType === "mouse" && e.button !== 0) || (ignore && e.target.closest(ignore))) return
    g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, axis: null, trail: [] }
  }, { signal })
  el.addEventListener("pointermove", (e) => {
    if (!g || e.pointerId !== g.id) return
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0
    g.trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp })
    if (g.trail.length > 6) g.trail.shift()
    if (!g.axis) {
      if (Math.hypot(dx, dy) < SLOP) return
      g.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
      swallow = true
      try { el.setPointerCapture(e.pointerId) } catch { /* already up */ }
      onStart?.(g.axis, e)
    }
    onMove?.({ dx, dy, axis: g.axis })
  }, { signal })
  const end = (e) => {
    if (!g || e.pointerId !== g.id) return
    const done = g; g = null
    if (!done.axis) return
    const { vx, vy } = velocity(done.trail)
    onEnd?.({ dx: e.clientX - done.x0, dy: e.clientY - done.y0, vx, vy, axis: done.axis, cancelled: e.type === "pointercancel" })
  }
  el.addEventListener("pointerup", end, { signal })
  el.addEventListener("pointercancel", end, { signal })
  el.addEventListener("click", (e) => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault() } }, { capture: true, signal })
  return { active: () => Boolean(g?.axis) }
}

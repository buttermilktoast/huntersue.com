// Emoji reactions: tap one under a photo, see how many people did. Anonymous counts, no comments.
// Keep the keys in step with REACTIONS in the merryroll API (api/src/lib.mjs). Only warm, family-safe
// emoji, mostly faces, and nothing newer than Emoji 14 (iOS 15.4), so every phone has the glyph.
export const REACTION_EMOJI = Object.freeze({
  heart: '❤️', laugh: '😂', love: '😍', aww: '🥹', clap: '👏', tree: '🎄',
  // The "more" picker, in its order: faces, then hearts and hands, then the season.
  smile: '😊', grin: '😄', rofl: '🤣', adore: '🥰', kiss: '😘', hug: '🤗', starstruck: '🤩',
  wow: '😮', halo: '😇', cool: '😎', party: '🥳', yum: '😋', wink: '😉', tear: '🥲',
  hearthands: '🫶', sparkleheart: '💖', hearts: '💕', thumbsup: '👍', hooray: '🙌', thanks: '🙏',
  sparkles: '✨', tada: '🎉', star: '🌟', gift: '🎁', snowman: '⛄', snowflake: '❄️', santa: '🎅', cookie: '🍪',
})
export const REACTION_NAMES = Object.freeze({
  heart: 'Heart', laugh: 'Laughing', love: 'Heart eyes', aww: 'Aww', clap: 'Clapping', tree: 'Christmas tree',
  smile: 'Smiling', grin: 'Big smile', rofl: 'Rolling with laughter', adore: 'Smiling with hearts', kiss: 'Blowing a kiss',
  hug: 'Hug', starstruck: 'Star-struck', wow: 'Wow', halo: 'Angel', cool: 'Cool', party: 'Party', yum: 'Yum', wink: 'Wink',
  tear: 'Smiling with a tear', hearthands: 'Heart hands', sparkleheart: 'Sparkling heart', hearts: 'Two hearts',
  thumbsup: 'Thumbs up', hooray: 'Hooray', thanks: 'Thank you', sparkles: 'Sparkles', tada: 'Celebrate', star: 'Star',
  gift: 'Present', snowman: 'Snowman', snowflake: 'Snowflake', santa: 'Santa', cookie: 'Cookie',
})
/** The row under every photo. The rest of what the API offers waits behind its "more" chip. */
export const QUICK_REACTIONS = Object.freeze(['heart', 'laugh', 'love', 'aww', 'clap', 'tree'])

/**
 * The emoji the page offers, in the API's order. Empty when the family has turned reactions off
 * (null) or the API predates them (missing), so the row simply doesn't appear.
 */
export function reactionsFromApi(list) {
  if (!Array.isArray(list)) return []
  return [...new Set(list.filter((k) => typeof k === 'string' && Object.hasOwn(REACTION_EMOJI, k)))]
}

/** The API's list split into the always-shown row and the picker, each in the API's order. */
export function splitReactions(keys) {
  return { quick: keys.filter((k) => QUICK_REACTIONS.includes(k)), more: keys.filter((k) => !QUICK_REACTIONS.includes(k)) }
}

/**
 * The row under one photo, which keeps one width on a phone however many emoji are in use. Picker
 * emoji that have taps (most first, ties in picker order) take the places of quick ones with none,
 * the rightmost first, so heart and laugh stay put. `rest` is the picker's taps that found no place;
 * the "more" chip shows them as its badge and keeps its add-a-face icon, so it still reads as "more".
 */
export function reactionRow(quick, more, counts = {}) {
  const used = more.map((k, i) => ({ k, i, n: counts[k] ?? 0 })).filter(({ n }) => n > 0).sort((a, b) => b.n - a.n || a.i - b.i)
  const free = quick.map((k, i) => i).filter((i) => !(counts[quick[i]] > 0))
  const placed = used.slice(0, free.length), keys = [...quick]
  free.slice(free.length - placed.length).forEach((slot, j) => { keys[slot] = placed[j].k })
  return { keys, rest: used.slice(placed.length).reduce((sum, { n }) => sum + n, 0) }
}

/**
 * Every emoji in use on one photo with its count, most taps first (ties in the API's order), for the
 * list under each polaroid in "All photos". Only emoji the page offers, so it's empty when they're off.
 */
export function reactionTally(keys, counts = {}) {
  return keys.map((k, i) => ({ k, i, n: counts[k] ?? 0 })).filter(({ n }) => n > 0).sort((a, b) => b.n - a.n || a.i - b.i).map(({ k, n }) => ({ k, n }))
}

/** One photo's counts, `{ heart: 3 }`: known emoji with whole counts above zero only. */
export function reactionCountsFromApi(r) {
  const out = {}
  if (!r || typeof r !== 'object') return out
  for (const k of Object.keys(REACTION_EMOJI)) if (Number.isInteger(r[k]) && r[k] > 0) out[k] = r[k]
  return out
}

const REACTED_KEY = "merryroll-demo-reactions-v1"

/** Which emoji this browser has tapped on each photo, so a second tap takes it back. */
export function createReactionMemory(getStorage = () => globalThis.localStorage) {
  let mine = {}
  try {
    const stored = JSON.parse(getStorage()?.getItem(REACTED_KEY) ?? 'null')
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) mine = stored
  } catch { /* Unavailable or invalid: start fresh. */ }
  const list = (id) => (Array.isArray(mine[id]) ? mine[id] : [])
  return {
    has: (id, key) => list(id).includes(key),
    /** Whether this browser has a reaction on any photo: the "Tap to react" line goes once it has. */
    any: () => Object.values(mine).some((keys) => Array.isArray(keys) && keys.length > 0),
    set(id, key, on) {
      const keys = new Set(list(id))
      if (on) keys.add(key); else keys.delete(key)
      if (keys.size) mine[id] = [...keys]; else delete mine[id]
      try { getStorage()?.setItem(REACTED_KEY, JSON.stringify(mine)) } catch { /* Remembered for this visit only. */ }
    },
  }
}

/**
 * The page's reactions: which emoji it offers, this browser's own taps, and the tap itself. A tap shows at
 * once; the API's counts replace the guess, and a failure puts it back. Everything that shows reactions
 * (the lightbox row, the "All photos" tallies, a scene's own touches) listens with `on`, so nothing but
 * this posts a reaction.
 */
export function createReactions(keys, { post } = {}) {
  keys = reactionsFromApi(keys)
  const { quick, more } = splitReactions(keys)
  const memory = createReactionMemory(), busy = new Set(), listeners = new Set()
  let disposed = false
  /** `pop` is the emoji just added, so its button can bounce; null for any other change. */
  const emit = (p, pop) => { for (const fn of listeners) fn(p, pop) }
  return {
    keys, quick, more, memory,
    enabled: keys.length > 0,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    tally: (p) => reactionTally(keys, p.reactions),
    /** On a sample page nothing is saved, so the counts include this browser's own taps from earlier visits. */
    withOwn(p) {
      const reactions = { ...p.reactions }
      for (const k of Object.keys(REACTION_EMOJI)) if (memory.has(p.id, k)) reactions[k] = (reactions[k] ?? 0) + 1
      return reactions
    },
    async toggle(p, k) {
      const id = `${p?.id}#${k}`
      if (!p || busy.has(id)) return
      const on = !memory.has(p.id, k), before = p.reactions ?? {}
      busy.add(id)
      memory.set(p.id, k, on)
      p.reactions = { ...before, [k]: Math.max(0, (before[k] ?? 0) + (on ? 1 : -1)) }
      emit(p, on ? k : null)
      try {
        if (post) p.reactions = await post({ pickId: p.id, emoji: k, on })
      } catch (e) {
        if (disposed) return
        console.warn("Reaction not saved:", e.message)
        memory.set(p.id, k, !on); p.reactions = before
      } finally {
        busy.delete(id)
        if (!disposed) emit(p, null)
      }
    },
    dispose() { disposed = true; listeners.clear() },
  }
}

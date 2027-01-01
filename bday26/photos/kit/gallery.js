// "All photos": every pick in a grid by month, with video badges, reaction tallies and "new since your
// last visit" (PROJECTS.md §4.1). First written for Photo Tree as its collage.
import { hash, rng } from "../images.js";
import { MONTHS_LONG, durationText, quickSrc } from "./media.js";
import { REACTION_EMOJI, REACTION_NAMES } from "./reactions.js";

/**
 * title() → the heading, e.g. "26 photos from 2026". closeLabel: what the ✕ says it goes back to.
 * onOpen(i) opens photo i (in the lightbox); onClose() runs after the grid closes.
 */
export function createGallery(root, { getPhotos, reactions, history, dateOf, dateText, title, closeLabel = "Close", onOpen, onClose = () => {} }) {
  const el = document.createElement("section");
  el.className = "collage"; el.hidden = true; el.setAttribute("aria-labelledby", "collage-title");
  el.innerHTML = '<div class="collage-head"><h2 id="collage-title"></h2><button class="round" id="collage-close" type="button">✕</button></div><div class="collage-body" id="collage-body"></div>';
  root.append(el);
  const $ = (id) => el.querySelector("#" + id);
  $("collage-close").setAttribute("aria-label", closeLabel);
  const tiles = [];
  let opener = null, built = false;

  // Under each photo: every emoji it has had, with its count, most first; this browser's own taps are
  // marked as in the lightbox. Kept current as reactions are added or taken back.
  function showTally(i) {
    const t = tiles[i], p = getPhotos()[i];
    if (!t || !p) return;
    t.tally.replaceChildren(...reactions.tally(p).map(({ k, n }) => {
      const s = document.createElement("span"); s.classList.toggle("mine", reactions.memory.has(p.id, k));
      s.append(REACTION_EMOJI[k], Object.assign(document.createElement("b"), { textContent: String(n) }));
      return s;
    }));
    label(i);
  }
  function label(i) {
    const { button, badge, text } = tiles[i];
    const r = reactions.tally(getPhotos()[i]).map(({ k, n }) => REACTION_NAMES[k] + " " + n).join(", ");
    button.setAttribute("aria-label", (badge.hidden ? "" : "New. ") + text + (r ? ". Reactions: " + r : ""));
  }

  function build() {
    built = true;
    const photos = getPhotos(), body = $("collage-body");
    body.replaceChildren();
    tiles.length = 0;
    $("collage-title").textContent = title();
    const byMonth = new Map();
    photos.forEach((p, i) => { const m = p.month === null ? -1 : dateOf(p).getMonth(); if (!byMonth.has(m)) byMonth.set(m, []); byMonth.get(m).push(i); });
    for (const [m, idx] of byMonth) {
      const sec = document.createElement("section"); sec.className = "month";
      const h = document.createElement("h3"); h.textContent = MONTHS_LONG[m] ?? "Undated";
      const n = document.createElement("span"); n.textContent = idx.length + " photo" + (idx.length > 1 ? "s" : ""); h.append(n);
      const grid = document.createElement("div"); grid.className = "grid";
      idx.forEach((i) => {
        const p = photos[i], b = document.createElement("button"); b.type = "button"; b.className = "pol";
        b.style.setProperty("--rot", ((rng(hash(p.id))() - 0.5) * 4).toFixed(2) + "deg");
        const text = [p.caption || (p.video ? "Video" : "Photo"), p.caption && p.video ? "video" : "", p.place, dateText(p)].filter(Boolean).join(", ");
        const badge = document.createElement("span"); badge.className = "new-photo-badge";
        badge.textContent = "New"; badge.hidden = !history.isNew(p); badge.setAttribute("aria-hidden", "true");
        b.append(badge);
        const tally = document.createElement("span"); tally.className = "tally"; tally.setAttribute("aria-hidden", "true");
        tiles[i] = { button: b, badge, text, tally };
        const img = document.createElement("img"); img.loading = "lazy"; img.alt = ""; img.src = quickSrc(p);
        if (p.video) {
          const play = document.createElement("span"); play.className = "play"; play.setAttribute("aria-hidden", "true");
          play.textContent = p.duration ? "▶ " + durationText(p.duration) : "▶"; b.append(play);
        }
        const cap = document.createElement("span"); cap.className = "cap";
        const pl = document.createElement("span"); pl.className = "place"; pl.textContent = p.place || "";
        const dt = document.createElement("span"); dt.className = "date"; dt.textContent = dateText(p);
        cap.append(pl, dt); b.append(img, cap, tally);
        showTally(i);
        b.addEventListener("click", () => onOpen(i));
        grid.append(b);
      });
      sec.append(h, grid); body.append(sec);
    }
  }
  const offReactions = reactions.on((p) => { const i = getPhotos().indexOf(p); if (i >= 0) showTally(i); });

  // Built the first time it opens, unless the scene built it already (and rebuilds it when its photos change).
  function open(from = document.activeElement) { if (!built) build(); opener = from; el.hidden = false; $("collage-close").focus(); }
  function close() { if (el.hidden) return; el.hidden = true; onClose(); opener?.focus?.(); }
  $("collage-close").addEventListener("click", close);

  return {
    build, open, close,
    isOpen: () => !el.hidden,
    /** Takes the "New" badge off once the photo has been seen. */
    markViewed(i) { const t = tiles[i]; if (!t) return; t.badge.hidden = true; label(i); },   // before the first build there's nothing to update
    dispose() { offReactions(); },
  };
}

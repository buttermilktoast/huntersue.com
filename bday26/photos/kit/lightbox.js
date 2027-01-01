// The photo and video viewer every template shares (PROJECTS.md §4.1), first written for Photo Tree.
// Swipe left or right for the next or previous photo, drag down to close, pinch or double-tap to zoom a
// photo; ‹ › and the arrow keys do the same. A video plays here and only here. The reaction row sits under
// every photo. A template restyles it with CSS custom properties (kit.css), not new markup.
import markup from "./lightbox-markup.js";
import { SLOP, isFlick, velocity } from "./gestures.js";
import { createPreloader, fullSrc, mediaLabel } from "./media.js";
import { createReactionBar } from "./reaction-bar.js";

const SWIPED_KEY = "merryroll-demo-swiped";
const remembered = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
const remember = (k) => { try { localStorage.setItem(k, "1"); } catch { /* private window: shown again next visit */ } };
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const clamp01 = (x) => clamp(x, 0, 1);

/**
 * getPhotos() → the scene's photos, in order. dateText(p) → the date written on the frame.
 * tilt: the frame's resting angle in degrees. onShow(i) runs after each photo is shown (opened, swiped
 * to or stepped to); onClose() after it closes. Returns { open, close, isOpen, index, fit, dispose }.
 */
export function createLightbox(root, { getPhotos, reactions, dateText, tilt = -1.2, onShow = () => {}, onClose = () => {}, signal }) {
  const holder = document.createElement("div");
  holder.innerHTML = markup;
  const lbEl = holder.firstElementChild;
  root.append(lbEl);
  const $ = (id) => lbEl.querySelector("#" + id);
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE_POINTER = matchMedia("(pointer: fine)").matches;
  const BASE_TILT = "rotate(" + tilt + "deg)";
  lbEl.style.setProperty("--lb-tilt", tilt + "deg");
  const preloadFull = createPreloader();
  const figEl = $("lb-figure");
  let lbIndex = -1, lastFocus = null, disposed = false;

  // dir: +1 for the next photo (it comes in from the right), -1 for the previous one, 0 to open one.
  function open(i, dir = 0) {
    const photos = getPhotos();
    if (!photos.length) return;
    closePicker(false);
    // Going past either end goes round to the other: say so, or it looks like the year started over.
    if (!lbEl.hidden && photos.length > 1 && (i < 0 || i >= photos.length)) flashNote(i < 0 ? "Round to the last photo" : "Back to the first photo");
    resetPhotoGesture();
    lbIndex = (i + photos.length) % photos.length;
    const p = photos[lbIndex];
    // Show the thumbnail the scene already loaded so the photo changes with its caption, then swap in the
    // full copy once it's decoded. Warm the neighbours' full copies so prev/next is instant.
    const img = $("lb-img"), at = lbIndex, quick = p.thumb || fullSrc(p);
    stopVideo();
    img.src = quick; img.alt = mediaLabel(p);
    if (p.video) {
      // A video: its still frame until it plays. Muted so phones let it start by itself; the controls unmute.
      // Nothing loads until it's opened (preload="none" and no src), so a scene never downloads video.
      const v = $("lb-video");
      v.poster = fullSrc(p); v.src = p.video; v.muted = true; v.setAttribute("aria-label", img.alt);
      v.hidden = false; img.hidden = true;
      v.play().catch(() => {}); // autoplay refused: the poster and controls stay
    } else if (quick !== fullSrc(p)) preloadFull(p).then((u) => { if (u && lbIndex === at) img.src = u; }); // a failed load keeps the thumbnail
    [1, -1].forEach((d) => preloadFull(photos[(lbIndex + d + photos.length) % photos.length]));
    // The caption is hand-written on the frame and the place goes underneath; with no caption, the place takes its spot.
    $("lb-caption").textContent = p.caption || p.place || ""; $("lb-date").textContent = dateText(p);
    $("lb-place").textContent = p.caption ? p.place || "" : "";
    $("lb-count").textContent = (lbIndex + 1) + " of " + photos.length;
    bar.show(p);
    // The next photo slides in from the side it's on, so a swipe and the arrows tell the same story.
    figEl.style.animation = "none";
    if (dir && !REDUCE) figEl.animate([{ transform: "translateX(" + dir * 45 + "%) rotate(" + (tilt + dir * 4) + "deg)", opacity: 0 }, { transform: BASE_TILT, opacity: 1 }], { duration: 340, easing: "cubic-bezier(.2, .8, .2, 1)" });
    else { void figEl.offsetWidth; figEl.style.animation = ""; }
    if (lbEl.hidden) { lastFocus = document.activeElement; lbEl.hidden = false; $("lb-next").focus(); teachSwipe(); }
    fit();
    onShow(lbIndex);
  }

  // Size the photo to the room that's actually left, so the ✕, caption, reactions and ‹ › row always fit.
  // CSS can't: vh on a phone is the height with the browser's toolbars hidden, and the caption wraps.
  // The frame narrows to the photo's shape. Measured twice, since a narrower frame can wrap the caption.
  const FRAME_PAD = 14;
  function fit() {
    if (lbIndex < 0 || lbEl.hidden) return;
    const p = getPhotos()[lbIndex], img = $("lb-img"), vid = $("lb-video");
    if (!p) return;
    const cs = getComputedStyle(lbEl), px = (v) => parseFloat(v) || 0;
    const side = px(getComputedStyle(figEl).paddingLeft) || FRAME_PAD;
    // A phone on its side lays the place, reactions and arrows beside the photo instead of under it (kit.css).
    const beside = cs.flexDirection === "row", meta = lbEl.querySelector(".lb-meta");
    const roomW = Math.min(600, lbEl.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight) - (beside ? meta.offsetWidth + px(cs.columnGap) : 0)) - side * 2;
    const roomH = lbEl.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom) - (beside ? 0 : px(cs.rowGap));
    const ratio = p.w > 0 && p.h > 0 ? p.w / p.h : img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 4 / 3;
    figEl.classList.add("fitted");
    for (let pass = 0; pass < 2; pass++) {
      const chrome = side + figEl.querySelector("figcaption").offsetHeight + (beside ? 0 : meta.offsetHeight);
      const h = Math.max(120, Math.min(620, roomH - chrome));
      const w = Math.max(Math.min(roomW, 240), Math.min(roomW, h * ratio));   // never so narrow the caption has no room
      figEl.style.width = (w + side * 2) + "px";
      img.style.height = vid.style.height = Math.round(Math.min(h, w / ratio)) + "px";
    }
    if (zoom.s > 1) setZoom(zoom.s, zoom.x, zoom.y);   // the box changed size: keep a zoomed photo covering it
  }
  $("lb-img").addEventListener("load", fit);   // a sample photo's shape is only known once it loads
  window.addEventListener("resize", fit, { signal });

  // The emoji row under the photo, and its "more" sheet over the lightbox (reaction-bar.js).
  const bar = createReactionBar({ reactions, host: lbEl, className: "lb-react", hintClass: "lb-react-hint", onRender: () => fit() });
  lbEl.querySelector(".lb-meta").insertBefore(bar.hint, $("lb-row")).after(bar.row);
  const closePicker = (refocus) => bar.closePicker(refocus);

  /** Stops the video and drops its download, so a closed or skipped video stops using data. */
  function stopVideo() {
    const v = $("lb-video");
    if (v.hidden) return;
    v.pause(); v.removeAttribute("src"); v.removeAttribute("poster"); v.load();
    v.hidden = true; $("lb-img").hidden = false;
  }
  function close() {
    if (lbEl.hidden) return;
    clearTimeout(teachTimer); $("lb-next").classList.remove("beckon");
    closePicker(false);
    stopVideo();
    resetPhotoGesture();
    $("lb-note").classList.remove("show");
    lbEl.hidden = true; lbIndex = -1;
    onClose();
    lastFocus?.focus?.();
  }
  $("lb-close").addEventListener("click", close);
  $("lb-prev").addEventListener("click", () => step(-1));
  $("lb-next").addEventListener("click", () => step(1));

  let noteTimer = 0;
  function flashNote(text, ms = 1800) {
    const n = $("lb-note"); n.textContent = text; n.classList.add("show");
    clearTimeout(noteTimer); noteTimer = setTimeout(() => n.classList.remove("show"), ms);
  }

  // ---------------------------------------------------------------------------------------------
  // Gestures, on one handler so they can't fight. A sideways drag carries the photo with the finger and
  // lets go onto the next one; a drag down puts it back; a pinch, a double tap or the wheel zooms the
  // photo inside its frame, and a zoomed photo pans instead. The buttons, the reactions and a video's
  // control strip keep their own taps and drags. The whole lightbox takes these (touch-action: none),
  // so a pinch zooms the photo, not the page under it.
  // ---------------------------------------------------------------------------------------------
  const ZOOM_MAX = 4, VIDEO_CONTROLS = 56;
  const zoom = { s: 1, x: 0, y: 0 }, pointers = new Map();
  let gesture = null, leaving = false, swallowClick = false, lastTap = null;
  const canZoom = () => $("lb-video").hidden;   // photos zoom; a video has its own player

  function setZoom(s, x, y, animate = false) {
    const img = $("lb-img"), box = $("lb-photo");
    s = clamp(s, 1, ZOOM_MAX);
    const mx = (box.clientWidth * (s - 1)) / 2, my = (box.clientHeight * (s - 1)) / 2;   // as far as it can go and still cover the box
    zoom.s = s; zoom.x = clamp(x, -mx, mx); zoom.y = clamp(y, -my, my);
    img.style.transition = animate && !REDUCE ? "transform 0.25s cubic-bezier(.2, .8, .2, 1)" : "";
    img.style.transform = s > 1 ? "translate(" + zoom.x + "px, " + zoom.y + "px) scale(" + s + ")" : "";
    lbEl.classList.toggle("zoomed", s > 1);
  }
  function fromMiddle(x, y) { const r = $("lb-photo").getBoundingClientRect(); return { x: x - (r.left + r.width / 2), y: y - (r.top + r.height / 2) }; }
  // Zoom keeping the spot under the fingers or cursor where it is.
  function zoomAt(cx, cy, s, animate = false) {
    const p = fromMiddle(cx, cy), k = clamp(s, 1, ZOOM_MAX) / zoom.s;
    setZoom(s, p.x - (p.x - zoom.x) * k, p.y - (p.y - zoom.y) * k, animate);
  }
  function resetPhotoGesture() {
    figEl.getAnimations().forEach((a) => a.cancel());
    figEl.style.transform = "";
    lbEl.style.removeProperty("--pull"); lbEl.classList.remove("settling");
    setZoom(1, 0, 0);
    gesture = null; pointers.clear(); leaving = false; lastTap = null;
  }
  // A drag that didn't go far enough: the photo springs back and the backdrop comes back.
  function settle() {
    const from = figEl.style.transform;
    figEl.style.transform = "";
    lbEl.classList.add("settling"); lbEl.style.removeProperty("--pull");
    setTimeout(() => lbEl.classList.remove("settling"), 260);
    if (from && !REDUCE) figEl.animate([{ transform: from }, { transform: BASE_TILT }], { duration: 240, easing: "cubic-bezier(.2, .8, .2, 1)" });
  }
  // The arrows, the arrow keys and a swipe all come here. A swipe throws the photo off the way it was going first.
  async function step(dir, dragged = false) {
    if (lbIndex < 0 || leaving) return;
    learnedSwipe();
    if (dragged && !REDUCE) {
      leaving = true;
      await figEl.animate([{ transform: figEl.style.transform || BASE_TILT }, { transform: "translateX(" + -dir * innerWidth + "px) rotate(" + (tilt - dir * 8) + "deg)", opacity: 0 }],
        { duration: 200, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }).finished.catch(() => {});
      if (lbIndex < 0) return;   // closed meanwhile
    }
    open(lbIndex + dir, dir);
  }
  async function pullClose() {
    if (!REDUCE) {
      leaving = true;
      lbEl.classList.add("settling"); lbEl.style.setProperty("--pull", "1");
      await figEl.animate([{ transform: figEl.style.transform || BASE_TILT }, { transform: "translateY(" + innerHeight * 0.5 + "px) scale(0.85) " + BASE_TILT, opacity: 0 }],
        { duration: 220, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }).finished.catch(() => {});
    }
    if (lbIndex >= 0) close();
  }
  function twoFingers() { const [a, b] = [...pointers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; }
  function capture(id) { try { lbEl.setPointerCapture(id); } catch { /* already up */ } }

  lbEl.addEventListener("pointerdown", (e) => {
    swallowClick = false;
    if (e.pointerType === "mouse") pointers.clear();   // a mouse is one pointer, whatever was missed
    if (leaving || pointers.size >= 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.target.closest("button, a, input, .lb-react, .react-pick")) return;
    if (e.target.tagName === "VIDEO" && e.clientY > e.target.getBoundingClientRect().bottom - VIDEO_CONTROLS) return;   // its scrubber
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      gesture = { mode: "tap", id: e.pointerId, x0: e.clientX, y0: e.clientY, onPhoto: e.target === $("lb-img"), trail: [] };
    } else if (canZoom()) {
      if (gesture?.mode === "swipe" || gesture?.mode === "pull") settle();
      const m = twoFingers();
      gesture = { mode: "pinch", m0: fromMiddle(m.x, m.y), d0: Math.max(m.d, 1), z0: { ...zoom } };
      pointers.forEach((_, id) => capture(id));
      swallowClick = true;
    }
  });
  lbEl.addEventListener("pointermove", (e) => {
    const pt = pointers.get(e.pointerId);
    if (!pt || !gesture) return;
    pt.x = e.clientX; pt.y = e.clientY;
    if (gesture.mode === "pinch") {
      if (pointers.size < 2) return;
      const m = twoFingers(), p = fromMiddle(m.x, m.y), z = gesture.z0;
      const s = clamp(z.s * (m.d / gesture.d0), 1, ZOOM_MAX), k = s / z.s;
      setZoom(s, p.x - (gesture.m0.x - z.x) * k, p.y - (gesture.m0.y - z.y) * k);   // follows the fingers as they move, too
      return;
    }
    if (e.pointerId !== gesture.id) return;
    const dx = e.clientX - gesture.x0, dy = e.clientY - gesture.y0;
    gesture.trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (gesture.trail.length > 6) gesture.trail.shift();
    if (gesture.mode === "tap") {
      if (Math.hypot(dx, dy) < SLOP) return;
      gesture.mode = zoom.s > 1 ? "pan" : Math.abs(dx) > Math.abs(dy) ? "swipe" : "pull";
      gesture.z0 = { ...zoom };
      swallowClick = true; capture(e.pointerId);
      figEl.getAnimations().forEach((a) => a.finish());   // an entrance still playing would hold the photo still
    }
    if (gesture.mode === "pan") setZoom(zoom.s, gesture.z0.x + dx, gesture.z0.y + dy);
    else if (gesture.mode === "swipe") figEl.style.transform = "translateX(" + dx + "px) rotate(" + (tilt + dx * 0.012) + "deg)";
    else {
      const y = dy > 0 ? dy : dy * 0.25;   // upward only gives a little
      figEl.style.transform = "translateY(" + y + "px) scale(" + (1 - Math.min(Math.max(y, 0), 400) / 1600) + ") " + BASE_TILT;
      lbEl.style.setProperty("--pull", clamp01(y / 320).toFixed(3));
    }
  });
  function endPointer(e) {
    if (!pointers.delete(e.pointerId) || !gesture) return;
    const g = gesture, cancelled = e.type === "pointercancel";
    if (g.mode === "pinch") {
      // One finger left on the photo carries on as a pan.
      const [rest] = pointers;
      gesture = rest ? { mode: "pan", id: rest[0], x0: rest[1].x, y0: rest[1].y, z0: { ...zoom }, trail: [] } : null;
      if (zoom.s < 1.05) setZoom(1, 0, 0, true);
      return;
    }
    if (e.pointerId !== g.id) return;
    gesture = null;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0, { vx, vy } = velocity(g.trail);   // px per ms
    if (g.mode === "swipe") {
      const far = Math.abs(dx) > Math.max(60, figEl.offsetWidth * 0.25);
      if (!cancelled && getPhotos().length > 1 && (far || isFlick(dx, vx))) step(dx < 0 ? 1 : -1, true); else settle();
    } else if (g.mode === "pull") {
      if (!cancelled && (dy > 110 || (vy > 0.6 && dy > 30))) pullClose(); else settle();
    } else if (g.mode === "tap" && !cancelled && g.onPhoto && canZoom()) {
      // A double tap (or double click) zooms in on that spot, or back out.
      if (lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
        lastTap = null;
        if (zoom.s > 1) setZoom(1, 0, 0, true); else zoomAt(e.clientX, e.clientY, 2.5, true);
      } else lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    }
  }
  lbEl.addEventListener("pointerup", endPointer);
  lbEl.addEventListener("pointercancel", endPointer);
  // A tap on the dim backdrop closes it, but not the click that ends a drag.
  lbEl.addEventListener("click", (e) => { if (swallowClick) { swallowClick = false; return; } if (e.target === lbEl) close(); });
  $("lb-photo").addEventListener("wheel", (e) => {
    if (!canZoom()) return;
    e.preventDefault();
    const d = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    zoomAt(e.clientX, e.clientY, zoom.s * Math.exp(-d * (e.ctrlKey ? 0.01 : 0.002)));   // ctrlKey: a trackpad pinch
  }, { passive: false });
  // Safari on a Mac pinches with gesture events, not ctrl+wheel. (On a phone the pointers above do it.)
  let gestureFrom = 1;
  lbEl.addEventListener("gesturestart", (e) => { e.preventDefault(); gestureFrom = zoom.s; });
  lbEl.addEventListener("gesturechange", (e) => { e.preventDefault(); if (!pointers.size && canZoom()) zoomAt(e.clientX, e.clientY, gestureFrom * e.scale); });

  // The first photo opened on a visit, until this browser has gone from one photo to the next, shows how:
  // the photo leans toward the next one and back, as a finger would push it, › pulses, and the note says so.
  let swiped = remembered(SWIPED_KEY), taught = false, teachTimer = 0;
  function teachSwipe() {
    if (swiped || taught || getPhotos().length < 2) return;
    taught = true;
    clearTimeout(teachTimer);
    teachTimer = setTimeout(() => {
      if (lbIndex < 0 || swiped || gesture || zoom.s > 1) return;
      flashNote(FINE_POINTER ? "Use › or the arrow keys for the next photo" : "Swipe for the next photo", 4000);
      $("lb-next").classList.add("beckon");
      teachTimer = setTimeout(() => $("lb-next").classList.remove("beckon"), 3600);
      if (!REDUCE && !FINE_POINTER) {
        figEl.animate([
          { transform: BASE_TILT },
          { transform: "translateX(-24%) rotate(" + (tilt - 2.2) + "deg)", offset: 0.3 },
          { transform: BASE_TILT, offset: 0.6 },
          { transform: "translateX(-9%) rotate(" + (tilt - 0.8) + "deg)", offset: 0.75 },
          { transform: BASE_TILT },
        ], { duration: 1500, easing: "cubic-bezier(.45, 0, .2, 1)" });
      }
    }, 800);   // after the photo's own entrance
  }
  function learnedSwipe() {
    clearTimeout(teachTimer); $("lb-next").classList.remove("beckon");
    if (!swiped) { swiped = true; remember(SWIPED_KEY); }
  }

  // Keys go to the lightbox first while it's open, so the scene under it doesn't also act on them.
  window.addEventListener("keydown", (e) => {
    if (lbEl.hidden) return;
    e.stopPropagation();
    if (bar.isPickerOpen()) { if (e.key === "Escape") closePicker(); }   // the sheet's own keys only
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "Escape") { if (zoom.s > 1) setZoom(1, 0, 0, true); else close(); }
  }, { capture: true, signal });

  return {
    open, close, fit,
    isOpen: () => !lbEl.hidden,
    index: () => lbIndex,
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(teachTimer); clearTimeout(noteTimer);
      stopVideo();
      bar.dispose();
    },
  };
}

// Balloons: a birthday party as bunches of photo balloons tied to a present. Swipe for the next bunch, tap a
// balloon to pop it and see the whole photo; it blows itself back up when you come back.
// The viewer, reactions and "All photos" come from ../kit.
import { createKit, createPreloader, durationText, fullSrc, imageUrl, isFlick, mediaLabel, quickSrc, trackDrag,
  MONTHS, MONTHS_LONG, REACTION_EMOJI } from "../kit/index.js";
import { hash, rng } from "../images.js";
import { arrange, bunches, isWide } from "./layout.js";
import markup from "./markup.js";

const COLORS = ["#e5383b", "#f9a11b", "#1f9e6e", "#7a4fd0", "#ec4f93", "#1e88c9"];
const SVG = "http://www.w3.org/2000/svg";
const LEARNED_KEY = "merryroll-demo-balloons-popped";
const remembered = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
const remember = (k) => { try { localStorage.setItem(k, "1"); } catch { /* private window: shown again next visit */ } };

export function mount(root, project, actions) {
  root.classList.add("balloons");
  root.innerHTML = markup;
  const $ = (id) => root.querySelector("#" + id);
  const make = (tag, className, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text != null) n.textContent = text; return n; };
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const events = new AbortController(), { signal } = events;
  let disposed = false;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!disposed) fn(); }, ms); timers.add(t); return t; };

  const kit = createKit(root, project, actions, {
    tilt: -0.8,
    galleryTitle: () => project.title + " · " + photos.length + (photos.length === 1 ? " photo" : " photos"),
    galleryCloseLabel: "Back to the balloons",
    // A swipe in the lightbox moves the bunches too, so closing it lands on the same photo's balloon.
    onShow: (i) => { const p = pageOf(i); if (p !== at) show(p, 0); seen(i); },
    onClose: reinflate,
  });
  const photos = kit.photos, { dateOf } = kit;
  const preload = createPreloader();
  const stage = $("bl-stage");

  const sides = { front: imageUrl(project.card.front), back: imageUrl(project.card.back) };
  const hasCard = Boolean(sides.front || sides.back);
  const recipient = project.recipient?.name ? project.recipient : null;
  let pages = [], at = 0, page = null, stageW = 0, stageH = 0, popped = null, flipped = false;

  $("bl-greeting").textContent = project.greeting + (recipient ? ", " + recipient.name : "");
  $("bl-title").textContent = project.title;
  const years = new Set(photos.filter((p) => p.month != null).map((p) => dateOf(p).getFullYear()));
  $("bl-year").textContent = years.size === 1 && !project.title.includes(String([...years][0])) ? [...years][0] : "";
  $("bl-card-btn").hidden = !hasCard;

  // ---- Pages: a personal note, the family's card when there is one, then the photos in bunches ----
  const cardPage = () => pages.findIndex((p) => p.card);
  const pageOf = (i) => pages.findIndex((p) => p.photos?.includes(i));
  function dealPages() {
    const per = isWide(stageW, stageH) ? 7 : 5;
    pages = [...(recipient?.message ? [{ note: true }] : []), ...(hasCard ? [{ card: true }] : []),
      ...bunches(photos.length, per).map((list) => ({ photos: list }))];
  }
  function measure() { const r = stage.getBoundingClientRect(); stageW = r.width; stageH = r.height; stage.style.setProperty("--stage-h", stageH + "px"); }

  // ---- One bunch ----
  // Every balloon sits in a layer as big as the stage that sways about the knot on the present, so its
  // string stays tied however it moves.
  function balloonLayer(box, tie, color, seed, n) {
    const r = rng(seed), layer = make("div", "bl-layer");
    layer.style.cssText = "--c:" + color + ";--sway:" + (0.7 + r() * 0.9).toFixed(2) + "deg;--beat:" + (4.5 + r() * 3).toFixed(2) + "s;--wait:-" + (r() * 6).toFixed(2) + "s;--n:" + n
      + ";transform-origin:" + tie.x + "px " + tie.y + "px";
    const svg = document.createElementNS(SVG, "svg"), string = document.createElementNS(SVG, "path");
    svg.setAttribute("class", "bl-string"); svg.setAttribute("aria-hidden", "true");
    const y = box.y + box.h / 2 + box.w * 0.05, bend = (r() - 0.5) * 50;
    string.setAttribute("d", "M" + box.x + " " + y + "C" + (box.x + bend) + " " + (y + (tie.y - y) * 0.45) + " " + tie.x + " " + (tie.y - (tie.y - y) * 0.3) + " " + tie.x + " " + tie.y);
    svg.append(string); layer.append(svg);
    return layer;
  }
  const sized = (el, box) => { Object.assign(el.style, { left: box.x - box.w / 2 + "px", top: box.y - box.h / 2 + "px", width: box.w + "px", height: box.h + "px" }); return el; };

  function photoBalloon(i, box, tie, n) {
    const p = photos[i], layer = balloonLayer(box, tie, COLORS[i % COLORS.length], hash(String(p.id)), n);
    const b = sized(make("button", "bl-balloon"), box); b.type = "button"; b.dataset.index = i;
    b.setAttribute("aria-label", "Pop this balloon: " + mediaLabel(p) + (p.video ? ", video" : "") + (kit.history.isNew(p) ? ", new" : ""));
    const skin = make("span", "bl-skin"), img = make("img"); img.alt = ""; img.draggable = false; img.src = box.w > 190 ? fullSrc(p) : quickSrc(p);
    skin.append(img); b.append(skin, make("span", "bl-knot"));
    if (p.video) b.append(make("span", "bl-tag bl-dur", "▶ " + durationText(p.duration)));
    const love = make("span", "bl-tag bl-love"); b.append(love); paintLove(p, love);
    if (kit.history.isNew(p)) b.append(make("span", "bl-newdot"));
    b.addEventListener("click", () => pop(b, i));
    layer.append(b);
    return layer;
  }
  function paintLove(p, el) {
    const tally = kit.reactions.tally(p), total = tally.reduce((s, { n }) => s + n, 0);
    el.hidden = !total; el.textContent = total ? REACTION_EMOJI[tally[0].k] + " " + total : "";
  }
  /** The card or the note: one plain balloon holding it up. */
  function hanging(info, tie) {
    const layer = balloonLayer({ x: stageW / 2, y: stageH * 0.12, w: stageH * 0.2, h: stageH * 0.24 }, tie, COLORS[info.card ? 0 : 4], 7, 0);
    const top = sized(make("span", "bl-balloon bl-plain"), { x: stageW / 2, y: stageH * 0.12 + 2, w: stageH * 0.2, h: stageH * 0.24 });
    top.append(make("span", "bl-skin"), make("span", "bl-knot")); layer.append(top);
    if (info.note) {
      const note = make("div", "bl-note"); note.tabIndex = 0;
      note.append(make("p", "bl-dear", "Dear " + recipient.name + ","), make("p", null, recipient.message));
      if (project.signature) note.append(make("p", "bl-sign", "Love, " + project.signature));
      layer.append(note);
      return layer;
    }
    const b = make("button", "bl-card"); b.type = "button";
    const img = make("img"); img.draggable = false; img.alt = ""; b.append(img);
    b.addEventListener("click", turnCard);
    layer.append(b);
    paintCard(b);
    return layer;
  }
  function paintCard(b = page?.querySelector(".bl-card")) {
    if (!b) return;
    b.firstChild.src = (flipped ? sides.back : sides.front) || sides.front || sides.back;
    b.setAttribute("aria-label", flipped ? "Our card, back. Turn it over" : "Our card, front. Turn it over");
  }
  function turnCard() {
    if (!sides.front || !sides.back) return;
    flipped = !flipped;
    const b = page?.querySelector(".bl-card");
    if (b && !REDUCE) b.animate([{ transform: "translateX(-50%) scaleX(1)" }, { transform: "translateX(-50%) scaleX(0)" }, { transform: "translateX(-50%) scaleX(1)" }], { duration: 360, easing: "ease-in-out" });
    later(paintCard, REDUCE ? 0 : 180); updateDock();
  }
  function buildPage(info) {
    const el = make("div", "bl-page"), tie = { x: stageW / 2, y: stageH };
    if (!info.photos) { el.append(hanging(info, tie)); return el; }
    const { balloons } = arrange(info.photos.length, stageW, stageH);
    el.append(...info.photos.map((i, n) => photoBalloon(i, balloons[n], tie, n)));
    return el;
  }

  // ---- Moving between bunches: the old one drifts off, the new one floats up ----
  function show(next, dir, { quiet = false } = {}) {
    const old = page;
    at = Math.max(0, Math.min(pages.length - 1, next));
    popped = null;
    page = pages[at] ? buildPage(pages[at]) : make("div", "bl-page");
    stage.append(page);
    if (old) {
      old.inert = true;
      if (!dir || REDUCE) old.remove();
      else {
        old.animate([{ transform: old.style.transform || "none", opacity: 1 }, { transform: "translate(" + -dir * 70 + "%, -60%) rotate(" + -dir * 8 + "deg)", opacity: 0 }], { duration: 520, easing: "cubic-bezier(.5, 0, .8, .4)", fill: "forwards" }).finished.then(() => old.remove(), () => old.remove());
      }
    }
    if (dir && !REDUCE) page.classList.add("rising");
    arrived(quiet);
  }
  function step(dir) {
    const next = at + dir;
    if (next < 0 || next >= pages.length) {
      hint(dir > 0 ? "That’s the last bunch" : "That’s the first bunch", 2200);
      if (!REDUCE) page?.animate([{ transform: page.style.transform || "none" }, { transform: "translateX(" + -dir * 18 + "px)" }, { transform: "none" }], { duration: 300, easing: "ease-out" });
      return false;
    }
    show(next, dir);
    return true;
  }
  function arrived(quiet) {
    const info = pages[at], list = info?.photos;
    const where = !info ? "" : info.note ? "A note for you" : info.card ? "Our card"
      : (list.length > 1 ? "Photos " + (list[0] + 1) + "–" + (list.at(-1) + 1) : "Photo " + (list[0] + 1)) + " of " + photos.length;
    $("bl-where").textContent = where;
    if (!quiet) $("bl-live").textContent = where;
    updateDock(); updateNewCount();
    const month = list ? photos[list[0]].month : null;
    for (const b of $("bl-months").children) b.setAttribute("aria-pressed", String(Number(b.dataset.month) === month));
    for (const i of pages[at + 1]?.photos ?? []) { const img = new Image(); img.src = quickSrc(photos[i]); }
  }
  function updateDock() {
    $("bl-prev").disabled = at <= 0; $("bl-next").disabled = at >= pages.length - 1;
    const onCard = hasCard && at === cardPage();
    $("bl-card-label").textContent = onCard && sides.front && sides.back ? (flipped ? "Turn back" : "Turn over") : "Our card";
  }
  function updateNewCount() { const n = kit.newCount(), el = $("bl-new-count"); el.textContent = n ? n + " new" : ""; el.hidden = !n; }
  function seen(i) {
    if (!kit.markViewed(i)) return;
    page?.querySelector('[data-index="' + i + '"] .bl-newdot')?.remove();
    updateNewCount();
  }

  // ---- Pop ----
  function pop(b, i) {
    if (popped) return;
    if (!remembered(LEARNED_KEY)) { remember(LEARNED_KEY); $("bl-hint").classList.add("quiet"); }
    preload(photos[i]);
    popped = b;
    if (REDUCE) { kit.lightbox.open(i); return; }
    b.classList.add("popped");
    burst(b);
    later(() => kit.lightbox.open(i), 230);
  }
  function burst(b) {
    const box = b.getBoundingClientRect(), home = stage.getBoundingClientRect(), r = rng(Date.now());
    const x = box.left + box.width / 2 - home.left, y = box.top + box.height / 2 - home.top;
    for (let k = 0; k < 22; k++) {
      const bit = make("i", k < 9 ? "bl-shred" : "bl-confetti"), a = r() * Math.PI * 2, far = box.width * (0.5 + r() * 0.8);
      bit.style.cssText = "left:" + x + "px;top:" + y + "px;background:" + (k < 9 ? getComputedStyle(b).getPropertyValue("--c") : COLORS[k % COLORS.length]);
      stage.append(bit);
      const dx = Math.cos(a) * far, dy = Math.sin(a) * far, turn = (r() - 0.5) * 900;
      bit.animate([{ transform: "translate(-50%, -50%) scale(1.2)", opacity: 1 },
        { transform: "translate(" + dx + "px, " + dy + "px) rotate(" + turn * 0.6 + "deg)", opacity: 1, offset: 0.45, easing: "ease-in" },
        { transform: "translate(" + dx * 1.15 + "px, " + (dy + 150) + "px) rotate(" + turn + "deg)", opacity: 0 }],
      { duration: 900 + r() * 400, easing: "cubic-bezier(.1, .8, .3, 1)" }).finished.then(() => bit.remove(), () => bit.remove());
    }
  }
  function reinflate() {
    const b = popped; popped = null;
    if (!b) return;
    b.classList.remove("popped");
    if (!b.isConnected) return;
    b.focus({ preventScroll: true });
    if (!REDUCE) b.animate([{ transform: "translateY(45%) scale(.12)" }, { transform: "translateY(-3%) scale(1.07)", offset: 0.7 }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.3, .6, .3, 1)" });
  }
  const offReactions = kit.reactions.on((p) => {
    const el = page?.querySelector('[data-index="' + photos.indexOf(p) + '"] .bl-love');
    if (el) paintLove(p, el);
  });

  // ---- Swipes: the bunch follows the finger ----
  let held = null;
  trackDrag(stage, {
    ignore: ".bl-note", signal,
    onStart(axis) { if (axis === "x") held = page; },
    onMove({ dx, axis }) {
      if (axis !== "x" || !held) return;
      const stuck = dx < 0 ? at >= pages.length - 1 : at <= 0, x = stuck ? dx * 0.25 : dx;
      held.style.transform = "translateX(" + x + "px) rotate(" + (x * 0.012).toFixed(2) + "deg)";
    },
    onEnd({ dx, vx, axis, cancelled }) {
      const el = held; held = null;
      if (axis !== "x" || !el) return;
      if (!cancelled && (Math.abs(dx) > Math.max(60, stageW * 0.22) || isFlick(dx, vx)) && step(dx < 0 ? 1 : -1)) return;
      const from = el.style.transform; el.style.transform = "";
      if (!REDUCE) el.animate([{ transform: from }, { transform: "none" }], { duration: 260, easing: "ease-out" });
    },
  });
  $("bl-prev").addEventListener("click", () => step(-1));
  $("bl-next").addEventListener("click", () => step(1));
  $("bl-all").addEventListener("click", (e) => kit.gallery.open(e.currentTarget));
  $("bl-card-btn").addEventListener("click", () => { const c = cardPage(); if (at === c) turnCard(); else show(c, c > at ? 1 : -1); });

  let bare = false;
  function setBare(on) {
    bare = on;
    $("bl-app").classList.toggle("bare", on);
    const btn = $("bl-chrome"), label = on ? "Show the words and buttons" : "Hide the words and buttons";
    btn.setAttribute("aria-pressed", String(on)); btn.setAttribute("aria-label", label); btn.title = label;
    resize();
  }
  $("bl-chrome").addEventListener("click", () => setBare(!bare));

  // Months: only for a page that covers more than one, so a single party never shows them.
  const firsts = new Map();
  photos.forEach(({ month }, i) => { if (month != null && !firsts.has(month)) firsts.set(month, i); });
  if (firsts.size > 1 && years.size === 1) {
    $("bl-months").hidden = false;
    $("bl-months").replaceChildren(...Array.from(firsts, ([month, i]) => {
      const b = make("button", null, firsts.size > 6 ? MONTHS[month][0] : MONTHS[month]); b.type = "button"; b.dataset.month = month;
      b.setAttribute("aria-label", MONTHS_LONG[month]);
      b.addEventListener("click", () => { const p = pageOf(i); if (p !== at) show(p, p > at ? 1 : -1); });
      return b;
    }));
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (kit.gallery.isOpen()) kit.gallery.close(); return; }
    if (kit.lightbox.isOpen() || kit.gallery.isOpen() || e.target.closest("input, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.toLowerCase() === "h") setBare(!bare);
    else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  }, { signal });

  const howTo = "Tap a balloon to pop it" + (photos.length > 5 ? ". Swipe for more." : ".");
  let hintTimer = 0;
  function hint(text, ms = 0) {
    const el = $("bl-hint");
    el.textContent = text; el.classList.remove("quiet");
    clearTimeout(hintTimer);
    if (ms) hintTimer = later(() => { el.textContent = howTo; el.classList.toggle("quiet", remembered(LEARNED_KEY)); }, ms);
  }

  function resize() {
    const first = pages[at]?.photos?.[0], special = pages[at];
    measure(); dealPages();
    const next = first != null ? pageOf(first) : pages.findIndex((p) => special?.card ? p.card : p.note);
    show(Math.max(0, next), 0, { quiet: true });
  }
  window.addEventListener("resize", resize, { signal });

  function cleanup() {
    if (disposed) return;
    disposed = true;
    events.abort();
    for (const t of timers) clearTimeout(t);
    timers.clear();
    offReactions();
    kit.dispose();
    root.classList.remove("balloons");
    root.replaceChildren();
  }

  try {
    measure(); dealPages();
    show(0, REDUCE ? 0 : 1, { quiet: true });
    hint(howTo);
    $("bl-loading").classList.add("gone");
    later(() => { $("bl-loading").hidden = true; }, 600);
    return cleanup;
  } catch (error) {
    cleanup();
    throw error;
  }
}

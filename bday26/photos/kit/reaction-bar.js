// The emoji reaction row and its "more" sheet (PROJECTS.md §4.1), first written for the lightbox. A scene
// can put one straight under its own photos too, so people react without opening anything.
//
// Tap one to add it, tap again to take it back. Counts are anonymous; this browser remembers its own taps.
// The API says which emoji are on (none when the family turns reactions off), and the row stays hidden
// without them.
//
// Most visitors are on a phone, so the row is one line that never grows: the six quick emoji and a
// "more" chip. The chip opens a sheet with the rest; once any of those are used on a photo, they take
// the places of quick emoji nobody has tapped (reactionRow). The chip always keeps its add-a-face
// icon, so it still says there's more; picker taps with no place left show as its badge.
import { REACTION_EMOJI, REACTION_NAMES, reactionRow } from "./reactions.js";

const ADD_FACE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M20.5 12A8.5 8.5 0 1 1 12 3.5"/><path d="M8.5 14.5q3.5 3.5 7 0"/><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/><path d="M19.5 1.5v6M16.5 4.5h6"/></svg>';
let sheets = 0;

/**
 * reactions: the kit's controller. host: where the "more" sheet goes (it covers the screen). className:
 * extra classes for the row, and hintClass for the "no one will know" line. onRender() runs after the row
 * changes, for a layout that sizes around it. Place `row` and `hint` yourself, then `show(photo)`;
 * `show(null)` keeps the row's space but hides it.
 */
export function createReactionBar({ reactions, host, className = "", hintClass = "", onRender = () => {} }) {
  const { quick: quickKeys, more: moreKeys, memory: reacted } = reactions;
  const make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const row = make("div", ("react-row " + className).trim());
  row.setAttribute("role", "group"); row.setAttribute("aria-label", "React to this photo");
  const hint = make("p", ("react-hint " + hintClass).trim());
  hint.textContent = "Tap to react · no one will know it's you";
  const titleId = "rp-title-" + ++sheets;
  const pick = make("div", "react-pick"); pick.hidden = true;
  pick.innerHTML = '<div class="rp-sheet" role="dialog" aria-modal="true" aria-labelledby="' + titleId + '"><div class="rp-head">' +
    '<div><h2 id="' + titleId + '">More reactions</h2><p>No one will know it\'s you. Tap one again to take it back.</p></div>' +
    '<button class="round rp-close" type="button" aria-label="Close">✕</button></div><div class="rp-grid"></div></div>';
  host.append(pick);
  const grid = pick.querySelector(".rp-grid");
  let photo = null, more = null;

  function reactButton(k, cls, onClick) {
    const b = make("button", cls); b.type = "button"; b.dataset.key = k;
    const e = make("span", "e"); e.textContent = REACTION_EMOJI[k]; e.setAttribute("aria-hidden", "true");
    const n = make("span", "n"); n.setAttribute("aria-hidden", "true");
    b.append(e, n);
    b.addEventListener("click", onClick);
    b.addEventListener("animationend", () => b.classList.remove("pop"));
    return b;
  }
  const toggle = (k) => { if (photo) reactions.toggle(photo, k); };
  const rowButton = (k) => reactButton(k, "react", () => toggle(k));
  row.replaceChildren(...quickKeys.map(rowButton));
  grid.replaceChildren(...moreKeys.map((k) => reactButton(k, "rp-item", () => { closePicker(); toggle(k); })));
  if (moreKeys.length) {   // an API that offers only the quick ones: no chip, no sheet
    more = make("button", "react more"); more.type = "button";
    more.setAttribute("aria-haspopup", "dialog"); more.setAttribute("aria-expanded", "false");
    more.innerHTML = ADD_FACE + '<span class="n" aria-hidden="true"></span>';
    more.addEventListener("click", openPicker);
    more.addEventListener("animationend", () => more.classList.remove("pop"));
    row.append(more);
  }

  const restartPop = (b) => { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); };
  function showCounts(b, p) {
    const k = b.dataset.key, n = p.reactions?.[k] ?? 0;
    b.querySelector(".n").textContent = n ? String(n) : "";
    b.setAttribute("aria-pressed", String(reacted.has(p.id, k)));
    b.setAttribute("aria-label", REACTION_NAMES[k] + (n ? ", " + n : ""));
  }
  function render(pop = null) {
    row.hidden = !reactions.enabled;
    row.classList.toggle("empty", !photo);
    // Says tapping is welcome and anonymous, until this browser's first reaction shows it knows.
    hint.hidden = row.hidden || !photo || reacted.any();
    if (row.hidden || !photo) { onRender(); return; }
    const p = photo, { keys, rest } = reactionRow(quickKeys, moreKeys, p.reactions ?? {});
    // Swap in a button only where this photo's row differs, so focus and a running pop survive.
    const slots = [...row.querySelectorAll(".react[data-key]")];
    keys.forEach((k, i) => { if (slots[i].dataset.key !== k) slots[i].replaceWith(slots[i] = rowButton(k)); });
    for (const b of slots) { showCounts(b, p); if (b.dataset.key === pop) restartPop(b); }
    if (more) {
      const off = moreKeys.filter((k) => !keys.includes(k));   // picker emoji not in the row
      more.classList.toggle("mine", off.some((k) => reacted.has(p.id, k)));
      more.querySelector(".n").textContent = rest ? String(rest) : "";
      more.setAttribute("aria-label", rest ? "More reactions, " + rest + " more so far" : "More reactions");
      if (off.includes(pop)) restartPop(more);
    }
    for (const b of grid.children) showCounts(b, p);
    onRender();
  }
  // A tap, or the API's answer to one: redraw if it's this row's photo.
  const off = reactions.on((p, pop) => { if (p === photo) render(pop); });

  function openPicker() {
    if (!photo) return;
    render();
    pick.hidden = false; more.setAttribute("aria-expanded", "true");
    (grid.querySelector('[aria-pressed="true"]') ?? grid.firstElementChild)?.focus({ preventScroll: true });
  }
  function closePicker(refocus = true) {
    if (pick.hidden) return;
    pick.hidden = true; more?.setAttribute("aria-expanded", "false");
    if (refocus) more?.focus({ preventScroll: true });
  }
  pick.querySelector(".rp-close").addEventListener("click", () => closePicker());
  pick.addEventListener("click", (e) => { if (e.target === e.currentTarget) closePicker(); });   // a tap above the sheet

  return {
    row, hint,
    /** The photo the row is for; null hides it and keeps its space. */
    show(p) { if (p !== photo) closePicker(false); photo = p ?? null; render(); },
    isPickerOpen: () => !pick.hidden,
    closePicker,
    dispose() { off(); pick.remove(); },
  };
}

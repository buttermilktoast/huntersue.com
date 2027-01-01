// The party photos as trading cards, like the printed invites. Tap one to open it.
import { createLightbox } from "./viewer/lightbox.js";
import { createPhotoHistory } from "./viewer/history.js";
import { MONTHS, dateReader, durationText, fullSrc, mediaLabel, quickSrc } from "./viewer/media.js";

// Five colors, so neighbours differ in rows of two and of four.
const TYPES = ["electric", "water", "fire", "grass", "psychic"];
/**
 * A wide photo takes two places, an upright one takes one. When a wide photo would leave a gap beside an upright
 * one, the next upright photo moves up to fill it, so the numbers and swiping follow what's on the page.
 */
export function arrange(photos) {
  const rest = [...photos], out = [];
  let odd = false;
  while (rest.length) {
    const fits = odd ? rest.findIndex((p) => !isWide(p)) : 0;
    const [p] = rest.splice(Math.max(0, fits), 1);
    out.push(p);
    if (!isWide(p)) odd = !odd;
  }
  return out;
}
const isWide = (p) => p.w > p.h;
const make = (tag, className, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text != null) n.textContent = text; return n; };

export function showCards(root, project) {
  const dateOf = dateReader(project.year);
  const photos = arrange(project.photos).map((photo) => ({ ...photo, viewKey: photo.id }));
  const history = createPhotoHistory(photos, project.historyKey);
  const list = root.querySelector("#cards");
  const buttons = photos.map(card);
  let last = 0;

  const lightbox = createLightbox(document.body, {
    getPhotos: () => photos,
    dateText: (p) => p.dateLabel || MONTHS[dateOf(p).getMonth()] + " " + dateOf(p).getDate(),
    onShow(i) {
      last = i;
      if (history.markViewed(photos[i])) buttons[i].querySelector(".new")?.remove();
    },
    // Come back to the card of the photo that was showing, which may not be the one first opened.
    onClose: () => setTimeout(() => { buttons[last].scrollIntoView({ block: "nearest" }); buttons[last].focus({ preventScroll: true }); }),
  });

  function card(p, i) {
    const b = make("button", "tcg " + TYPES[i % TYPES.length]);
    b.type = "button";
    b.style.setProperty("--n", i);
    b.setAttribute("aria-label", [history.isNew(p) ? "New" : "", "Photo " + (i + 1), mediaLabel(p), p.video ? "video" : ""].filter(Boolean).join(", "));
    const top = make("span", "tcg-top"), art = make("span", "tcg-art"), img = make("img");
    top.append(make("span", "tcg-no", "No. " + String(i + 1).padStart(3, "0")), make("i", "energy", "★"));
    img.alt = ""; img.loading = i < 6 ? "eager" : "lazy"; img.decoding = "async"; img.src = quickSrc(p);
    // A wide photo takes two places on a phone, where a small copy would look soft.
    const wide = isWide(p);
    if (wide) { b.classList.add("wide"); if (p.thumb && p.url) { img.srcset = quickSrc(p) + " 640w, " + fullSrc(p) + " 2048w"; img.sizes = "(max-width: 699px) 92vw, 520px"; } }
    art.append(img);
    if (p.video) art.append(make("span", "tcg-play", "▶ " + durationText(p.duration)));
    if (history.isNew(p)) art.append(make("span", "new", "New!"));
    b.append(top, art);
    if (p.caption) b.append(make("span", "tcg-name", p.caption));
    b.addEventListener("click", () => lightbox.open(i));
    const item = make("li", wide ? "wide" : ""); item.append(b); list.append(item);
    return b;
  }

  root.querySelector("#count").textContent = photos.length + (photos.length === 1 ? " photo" : " photos");
  root.hidden = false;
}

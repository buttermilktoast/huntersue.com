// The shared kit (PROJECTS.md §4.1): what every template gets, so a template only designs its scene.
// The lightbox (swipes, zoom, video, reactions), "All photos", the reactions themselves and the
// "new since your last visit" history. createKit(root, project, actions, options) builds them all.
import { createGallery } from "./gallery.js";
import { createPhotoHistory } from "./history.js";
import { createLightbox } from "./lightbox.js";
import { MONTHS, dateReader } from "./media.js";
import { createReactions } from "./reactions.js";

export { trackDrag, isFlick, velocity, SLOP } from "./gestures.js";
export * from "./media.js";
export { REACTION_EMOJI, REACTION_NAMES } from "./reactions.js";
export { createReactionBar } from "./reaction-bar.js";

/**
 * options:
 * - getPhotos() → the scene's current photos (by default, kit.photos)
 * - tilt: the lightbox frame's resting angle, in degrees
 * - galleryTitle() and galleryCloseLabel for "All photos"
 * - onShow(i) after the lightbox shows photo i; onClose() after it closes; onGalleryClose()
 */
export function createKit(root, project, actions = {}, options = {}) {
  const events = new AbortController();
  const year = project.year;
  const dateOf = dateReader(year);
  const dateText = (p) => p.dateLabel ?? (MONTHS[dateOf(p).getMonth()] + " " + dateOf(p).getDate());
  const reactions = createReactions(project.reactions, { post: actions.postReaction });
  // Each pick keeps the key the "new" history knows it by. On a sample page nothing is saved, so the counts
  // include this browser's own taps.
  const photos = project.photos.map((photo) => ({
    ...photo,
    viewKey: photo.viewKey ?? photo.id,
    reactions: project.sample ? reactions.withOwn(photo) : { ...photo.reactions },
  }));
  const getPhotos = options.getPhotos ?? (() => photos);
  const history = createPhotoHistory(photos, project.historyKey);
  const lightbox = createLightbox(root, {
    getPhotos, reactions, dateText, tilt: options.tilt, signal: events.signal,
    onShow: (i) => options.onShow?.(i), onClose: () => options.onClose?.(),
  });
  const gallery = createGallery(root, {
    getPhotos, reactions, history, dateOf, dateText,
    title: options.galleryTitle ?? (() => getPhotos().length + " photos from " + year),
    closeLabel: options.galleryCloseLabel,
    onOpen: (i) => (options.openPhoto ?? lightbox.open)(i),
    onClose: () => options.onGalleryClose?.(),
  });
  return {
    photos, reactions, history, lightbox, gallery, dateOf, dateText,
    /** Marks photo i seen. True if it was new, so the scene can take its own "new" marks off too. */
    markViewed(i) {
      const p = getPhotos()[i];
      if (!p || !history.markViewed(p)) return false;
      gallery.markViewed(i);
      return true;
    },
    newCount: () => getPhotos().filter(history.isNew).length,
    dispose() {
      events.abort();
      lightbox.dispose(); gallery.dispose(); reactions.dispose();
    },
  };
}

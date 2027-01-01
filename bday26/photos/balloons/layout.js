// How the photos share out between bunches, and where each balloon floats. No DOM, so node can test it.

/** Balloon centres for 1 to 7 balloons: x and y as a share of the room above the present, and a relative size. */
const SLOTS = {
  1: [[0.5, 0.42, 1.5]],
  2: [[0.3, 0.34, 1.2], [0.7, 0.48, 1.15]],
  3: [[0.5, 0.24, 1.15], [0.25, 0.56, 1.05], [0.75, 0.6, 1.05]],
  4: [[0.3, 0.23, 1.05], [0.72, 0.28, 1.05], [0.26, 0.68, 1], [0.72, 0.72, 1]],
  5: [[0.5, 0.17, 1.02], [0.21, 0.37, 0.92], [0.79, 0.4, 0.92], [0.33, 0.74, 0.92], [0.69, 0.77, 0.9]],
};
const WIDE = {
  ...SLOTS,
  3: [[0.5, 0.32, 1.2], [0.24, 0.52, 1.1], [0.76, 0.54, 1.1]],
  4: [[0.38, 0.3, 1.05], [0.63, 0.34, 1.05], [0.15, 0.56, 1], [0.86, 0.6, 1]],
  5: [[0.5, 0.26, 1.05], [0.28, 0.38, 1], [0.72, 0.4, 1], [0.1, 0.62, 0.95], [0.9, 0.64, 0.95]],
  6: [[0.38, 0.25, 1], [0.62, 0.28, 1], [0.19, 0.42, 0.95], [0.81, 0.45, 0.95], [0.07, 0.74, 0.88], [0.93, 0.76, 0.88]],
  7: [[0.5, 0.24, 1.02], [0.31, 0.3, 0.96], [0.69, 0.33, 0.96], [0.15, 0.5, 0.92], [0.85, 0.53, 0.92], [0.05, 0.8, 0.84], [0.95, 0.82, 0.84]],
};

/**
 * Bunches of up to `per` photos, in order, evened out so a last bunch of one never floats alone
 * (11 photos in fives become 4, 4 and 3).
 */
export function bunches(count, per) {
  const total = Math.ceil(count / per), base = Math.floor(count / (total || 1)), extra = count - base * total;
  let next = 0;
  return Array.from({ length: total }, (_, i) => Array.from({ length: base + (i < extra ? 1 : 0) }, () => next++));
}

/** Room for a wide bunch of seven. A short but narrow stage still gets the upright arrangement. */
export const isWide = (w, h) => w > 440 && w > h * 1.15;

/** Balloon boxes in pixels for `n` balloons in a `w` × `h` stage. `tie` is where the strings meet. */
export function arrange(n, w, h) {
  const wide = isWide(w, h), slots = (wide ? WIDE : SLOTS)[n];
  const room = h * 0.9;
  // A balloon is 1.2 times as tall as it's wide. Small enough that neighbours only brush.
  const size = wide ? Math.min(w / (n * 0.92 + 0.6), room * 0.5) : Math.min(w * 0.4, room * (n > 3 ? 0.3 : 0.36));
  return {
    tie: { x: w / 2, y: h },
    balloons: slots.map(([x, y, k]) => {
      const bw = Math.min(size * k, w * 0.72), bh = bw * 1.2;
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), v));
      return { w: bw, h: bh, x: clamp(x * w, bw / 2 + 4, w - bw / 2 - 4), y: clamp(y * room, bh / 2 + 4, room - bh / 2) };
    }),
  };
}

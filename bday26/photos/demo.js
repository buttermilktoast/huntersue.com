// The ?demo party, painted on canvas: no real photo, child or place.
import { hash, lin, rng } from "./images.js";
import { REACTION_EMOJI } from "./kit/reactions.js";

const PARTY = ["#e5383b", "#ffd84d", "#1f9e6e", "#7a4fd0", "#ec4f93", "#1e88c9"];
const MOMENTS = [
  ["Blowing up the last balloon", "balloons"], ["The cake, before", "cake"], ["Everyone’s here", "friends"],
  ["Cupcakes didn’t last long", "cupcakes"], ["Bubbles!", "bubbles"], ["Waiting for the piñata", "pinata"],
  ["One big swing", "pinata"], ["Party hats on", "hats"], ["Presents pile", "presents"],
  ["Six candles, one breath", "candles"], ["Musical chairs, round three", "friends"], ["Splash break", "pool"],
  ["Cousins", "hats"], ["Confetti everywhere", "confetti"], ["Opening the big one", "presents"],
  ["Sparkler goodbye", "sparkler"], ["Turtle visit next door", "pool"], ["Cake, after", "cupcakes"],
].map(([caption, scene], i) => ({ id: "b" + i, takenAt: "2026-06-20", place: i === 11 || i === 16 ? "The pool" : "Home", caption, scene }));

const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const fill = (c, w, h, a, b) => { c.fillStyle = lin(c, 0, 0, 0, h, [[0, a], [1, b]]); c.fillRect(0, 0, w, h); };
const SKIN = ["#f2c9a1", "#c68642", "#8d5524", "#e0ac69", "#ffdbac"], HAIR = ["#2b1b12", "#5a3825", "#14100e", "#8a5a2b"];
function kid(c, x, y, s, r, hat) {
  const skin = SKIN[Math.floor(r() * 5)], shirt = PARTY[Math.floor(r() * 6)];
  c.fillStyle = shirt; c.beginPath(); c.ellipse(x, y + s * 1.9, s * 1.15, s * 1.15, 0, Math.PI, 0); c.fill();
  dot(c, x, y - s * 0.12, s * 1.04, HAIR[Math.floor(r() * 4)]); dot(c, x, y + s * 0.12, s * 0.9, skin);
  for (const k of [-1, 1]) dot(c, x + k * s * 0.33, y + s * 0.05, s * 0.09, "#22160f");
  c.strokeStyle = "#7a2b25"; c.lineWidth = s * 0.09; c.lineCap = "round"; c.beginPath(); c.arc(x, y + s * 0.3, s * 0.34, 0.25, Math.PI - 0.25); c.stroke();
  if (hat) { c.fillStyle = PARTY[Math.floor(r() * 6)]; c.beginPath(); c.moveTo(x - s * 0.55, y - s * 0.72); c.lineTo(x + s * 0.55, y - s * 0.72); c.lineTo(x, y - s * 2.1); c.fill(); dot(c, x, y - s * 2.1, s * 0.2, "#fff"); }
}
function balloon(c, x, y, s, col) { c.strokeStyle = "#ffffffaa"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + s * 1.2); c.quadraticCurveTo(x + 12, y + s * 2.2, x, y + s * 3.4); c.stroke(); c.fillStyle = col; c.beginPath(); c.ellipse(x, y, s, s * 1.2, 0, 0, Math.PI * 2); c.fill(); dot(c, x - s * 0.35, y - s * 0.5, s * 0.18, "#ffffffa0"); }
function cake(c, x, y, s, lit) {
  c.fillStyle = "#fff"; c.beginPath(); c.ellipse(x, y + s * 0.72, s * 1.35, s * 0.2, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#ec4f93"; c.fillRect(x - s, y, s * 2, s * 0.7); c.fillStyle = "#fff4e0"; c.fillRect(x - s * 0.68, y - s * 0.55, s * 1.36, s * 0.56);
  for (let i = 0; i < 9; i++) dot(c, x - s + i * s * 0.25, y + 2, s * 0.13, "#fff");
  for (let i = 0; i < 6; i++) { const cx = x - s * 0.5 + i * s * 0.2; c.fillStyle = PARTY[i]; c.fillRect(cx - 3, y - s * 0.95, 6, s * 0.4); if (lit) { c.save(); c.shadowColor = "#ffc34d"; c.shadowBlur = 24; dot(c, cx, y - s * 1.04, 7, "#ffe9a3"); c.restore(); } }
}
function sprinkle(c, w, h, r, n) { for (let i = 0; i < n; i++) { c.save(); c.translate(r() * w, r() * h); c.rotate(r() * 6); c.fillStyle = PARTY[i % 6]; c.fillRect(-4, -7, 8, 14); c.restore(); } }
const ROOM = ["#ffe7b8", "#f7b98b"], YARD = ["#8fd3f0", "#6fbf62"];
const PAINT = {
  balloons(c, w, h, r) { fill(c, w, h, "#bfe6f5", "#e9f7ee"); for (let i = 0; i < 9; i++) balloon(c, w * (0.1 + i * 0.1), h * (0.18 + r() * 0.34), h * 0.12, PARTY[i % 6]); kid(c, w * 0.5, h * 0.7, h * 0.13, r); },
  cake(c, w, h) { fill(c, w, h, ...ROOM); cake(c, w / 2, h * 0.56, h * 0.33, false); },
  candles(c, w, h, r) { fill(c, w, h, "#3a1f3d", "#8a3f3a"); kid(c, w * 0.5, h * 0.3, h * 0.15, r, true); cake(c, w / 2, h * 0.76, h * 0.25, true); },
  friends(c, w, h, r) { fill(c, w, h, ...YARD); for (let i = 0; i < 5; i++) kid(c, w * (0.14 + i * 0.18), h * (0.48 + (i % 2) * 0.1), h * 0.11, r, i % 2); },
  hats(c, w, h, r) { fill(c, w, h, "#ffd9e4", "#ffb7a1"); kid(c, w * 0.34, h * 0.52, h * 0.17, r, true); kid(c, w * 0.68, h * 0.56, h * 0.16, r, true); },
  cupcakes(c, w, h) { fill(c, w, h, "#fff1cf", "#f6cf9c"); for (let i = 0; i < 6; i++) { const x = w * (0.22 + (i % 3) * 0.28), y = h * (0.36 + Math.floor(i / 3) * 0.38), s = h * 0.11; c.fillStyle = PARTY[i]; c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.lineTo(x + s * 0.7, y + s * 1.2); c.lineTo(x - s * 0.7, y + s * 1.2); c.fill(); dot(c, x, y - s * 0.15, s * 1.05, "#fff8ee"); dot(c, x, y - s * 1.1, s * 0.24, "#e5383b"); } },
  bubbles(c, w, h, r) { fill(c, w, h, ...YARD); kid(c, w * 0.3, h * 0.6, h * 0.14, r); for (let i = 0; i < 24; i++) { const x = w * (0.35 + r() * 0.65), y = r() * h * 0.8, s = 7 + r() * 24; c.strokeStyle = "#ffffffd0"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, s, 0, 7); c.stroke(); dot(c, x - s * 0.35, y - s * 0.35, s * 0.18, "#fff"); } },
  pinata(c, w, h, r) { fill(c, w, h, ...YARD); const x = w * 0.56, y = h * 0.28; c.strokeStyle = "#6b4a2b"; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y); c.stroke(); for (let i = 0; i < 8; i++) { c.fillStyle = PARTY[i % 6]; c.save(); c.translate(x, y + h * 0.06); c.rotate(i * Math.PI / 4); c.beginPath(); c.moveTo(-h * 0.05, 0); c.lineTo(h * 0.05, 0); c.lineTo(0, h * 0.2); c.fill(); c.restore(); } dot(c, x, y + h * 0.06, h * 0.09, "#ffd84d"); kid(c, w * 0.3, h * 0.66, h * 0.13, r); sprinkle(c, w, h, r, 14); },
  presents(c, w, h, r) { fill(c, w, h, ...ROOM); [[0.3, 0.72, 0.3], [0.66, 0.74, 0.26], [0.47, 0.42, 0.24]].forEach(([x, y, s], i) => { const S = h * s, X = w * x - S / 2, Y = h * y - S / 2; c.fillStyle = PARTY[(i * 2 + Math.floor(r() * 6)) % 6]; c.fillRect(X, Y, S, S); c.fillStyle = "#fff"; c.fillRect(X + S * 0.43, Y, S * 0.14, S); c.fillRect(X, Y + S * 0.43, S, S * 0.14); dot(c, X + S * 0.36, Y - 5, S * 0.12, "#fff"); dot(c, X + S * 0.64, Y - 5, S * 0.12, "#fff"); }); },
  pool(c, w, h, r) { fill(c, w, h, "#64d2e6", "#1a86b8"); c.strokeStyle = "#ffffff88"; c.lineWidth = 3; for (let i = 0; i < 12; i++) { const y = r() * h, x = r() * w; c.beginPath(); c.arc(x, y, 24, 0.3, 2.6); c.stroke(); } dot(c, w * 0.5, h * 0.64, h * 0.27, "#ffd84d"); dot(c, w * 0.5, h * 0.64, h * 0.16, "#2ba3c9"); kid(c, w * 0.5, h * 0.42, h * 0.13, r); },
  confetti(c, w, h, r) { fill(c, w, h, "#fff4d6", "#ffd0dc"); kid(c, w * 0.36, h * 0.6, h * 0.14, r, true); kid(c, w * 0.66, h * 0.58, h * 0.14, r); sprinkle(c, w, h, r, 90); },
  sparkler(c, w, h, r) { fill(c, w, h, "#101c3d", "#33305f"); kid(c, w * 0.34, h * 0.62, h * 0.14, r); c.save(); c.shadowColor = "#ffcf5c"; c.shadowBlur = 20; c.strokeStyle = "#ffe7a6"; c.lineWidth = 2; for (let i = 0; i < 34; i++) { const a = r() * 7, d = h * (0.08 + r() * 0.16); c.beginPath(); c.moveTo(w * 0.64, h * 0.36); c.lineTo(w * 0.64 + Math.cos(a) * d, h * 0.36 + Math.sin(a) * d); c.stroke(); } c.restore(); },
};
function paint({ id, scene }) {
  const [w, h] = hash(id) % 3 ? [480, 360] : [360, 480], canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  PAINT[scene](canvas.getContext("2d"), w, h, rng(hash(id)));
  return canvas;
}

const COUNTS = { b1: { heart: 4, yum: 3 }, b2: { heart: 2 }, b6: { laugh: 5, clap: 2 }, b9: { tada: 7, heart: 3 }, b13: { party: 4 } };
export const demo = () => ({
  reactions: Object.keys(REACTION_EMOJI),
  card: { title: "The big party", greeting: "Thanks for coming!", year: 2026 },
  photos: MOMENTS.map((m) => ({ ...m, url: paint(m).toDataURL("image/jpeg", 0.87), reactions: { ...COUNTS[m.id] } })),
});

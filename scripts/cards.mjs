// Printable invite cards styled like a trading card: 2.5" x 3.5", nine per
// US Letter sheet, edge to edge so each cut line serves two cards.
//   node scripts/cards.mjs                 # data/guests.csv (needs codes) -> out/
//   node scripts/cards.mjs --guests=x.csv --event=x.json --out=dir
// seed.mjs calls buildCards() after it assigns codes.
// Only date, time and rsvpBy from event.json go on the card; the address
// stays behind the code.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import QRCode from "qrcode";
import { readCsv, SITE } from "./lib.mjs";

const PER_SHEET = 9;
const ART = readFileSync(new URL("../bday26/birthday-team.svg", import.meta.url));
const ART_SRC = "data:image/svg+xml;base64," + ART.toString("base64");

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const safe = (s) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
// "Saturday, January 24" -> "Sat, Jan 24" so it fits on one line.
const short = (s) => String(s)
  .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*day\b/g, "$1")
  .replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]+\b/g, "$1")
  .replace(/,? \d{4}\b/, "");

async function card(g, i, total, event, site) {
  const url = site + "?c=" + g.code;
  const qr = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
  const when = [event.date && short(event.date), event.time].filter(Boolean).join(" · ");
  const rsvpBy = event.rsvpBy ? short(event.rsvpBy) : "";
  const nameSize = g.kid.length > 14 ? "xs" : g.kid.length > 9 ? "sm" : "";
  const num = (n) => String(n).padStart(3, "0");
  return `
  <article class="card">
    <div class="face">
      <header class="top">
        <span class="stage">Birthday</span>
        <h2 class="name">Hunter</h2>
        <span class="hp"><small>HP</small>10</span>
        <i class="energy">★</i>
      </header>
      <div class="art"><img src="${ART_SRC}" alt=""></div>
      <p class="ribbon">★ You're Invited! ★</p>
      <section class="move">
        <span class="cost"><i class="energy">★</i><i class="energy red">★</i></span>
        <b class="move-name">10th Birthday Party</b>
        <span class="dmg">10</span>
        <p>${when ? esc(when) : "Scan the code for when &amp; where!"}</p>
      </section>
      <section class="move scan">
        <div class="qr">${qr}</div>
        <div>
          <b class="move-name">Scan &amp; RSVP</b>
          <p>See the party details and tell us if you can come${rsvpBy ? " by " + esc(rsvpBy) : ""}.</p>
        </div>
      </section>
      <footer class="stats">
        <div class="who"><small>Trainer</small><b class="${nameSize}">${esc(g.kid)}</b></div>
        <div><small>Code</small><b class="code">${g.code}</b></div>
        ${rsvpBy ? "<div><small>RSVP by</small><b>" + esc(rsvpBy) + "</b></div>" : ""}
      </footer>
      <p class="flavor">${esc(g.kid)}, we choose you! No camera? Go to
        <b>${esc(site.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</b> and enter your code.</p>
      <p class="fine"><span>Illus. Bagon &amp; Pikachu</span><span>${num(i + 1)}/${num(total)} ★</span></p>
    </div>
  </article>`;
}

// Crop marks sit in the sheet margin on every cut line.
const CROPS = [0.5, 3, 5.5, 8].map((x) =>
    `<i class="crop v" style="left:${x}in;top:0"></i><i class="crop v" style="left:${x}in;bottom:0"></i>`).join("")
  + [0.25, 3.75, 7.25, 10.75].map((y) =>
    `<i class="crop h" style="top:${y}in;left:0"></i><i class="crop h" style="top:${y}in;right:0"></i>`).join("");

const CSS = `
  @page { size: letter; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; background: #888; }
  body { font-family: "Nunito", system-ui, sans-serif; color: #142e59; }
  .sheet { position: relative; width: 8.5in; height: 11in; background: #fff; overflow: hidden; break-after: page; }
  @media screen { .sheet { margin: 20px auto; box-shadow: 0 4px 20px #0005; } }
  .grid { position: absolute; left: 0.5in; top: 0.25in; display: grid;
    grid-template-columns: repeat(3, 2.5in); grid-template-rows: repeat(3, 3.5in); }
  .crop { position: absolute; background: #000; }
  .crop.v { width: 0.5pt; height: 0.16in; margin-left: -0.25pt; }
  .crop.h { height: 0.5pt; width: 0.36in; margin-top: -0.25pt; }

  .card { width: 2.5in; height: 3.5in; padding: 0.11in;
    background: linear-gradient(135deg, #ffe45c, #f5c518 40%, #ffe45c 60%, #e9b90f); }
  .face { height: 100%; display: flex; flex-direction: column; gap: 0.03in;
    padding: 0.04in 0.07in 0.035in; border-radius: 0.05in; overflow: hidden;
    border: 0.75pt solid #c9a01a;
    background:
      radial-gradient(circle at 80% 18%, #fff9 0 8%, transparent 30%),
      linear-gradient(165deg, #fff7cf, #ffe58f 45%, #ffef9e 70%, #fff4c4); }

  .top { display: flex; align-items: baseline; gap: 0.04in; height: 0.27in; flex: none; }
  .stage { align-self: center; font: 900 4.6pt/1 "Nunito", sans-serif; text-transform: uppercase; letter-spacing: .05em;
    color: #fff; background: #142e59; padding: 1.6pt 3pt 1.3pt; border-radius: 3pt; transform: skewX(-8deg); }
  .name { margin: 0; flex: 1; font: 400 16pt/1 "Lilita One", sans-serif; color: #142e59; }
  .hp { font: 400 14pt/1 "Lilita One", sans-serif; color: #d71c36; }
  .hp small { font: 900 5.5pt/1 "Nunito", sans-serif; margin-right: 1pt; color: #142e59; }
  .energy { display: inline-grid; place-items: center; width: 0.15in; height: 0.15in; border-radius: 50%; flex: none;
    font: normal 7pt/1 sans-serif; color: #fff; background: radial-gradient(circle at 35% 30%, #ffe66e, #f0a810);
    border: 0.75pt solid #142e59; align-self: center; }
  .energy.red { background: radial-gradient(circle at 35% 30%, #ff7a86, #d71c36); }

  .art { height: 0.86in; flex: none; position: relative; overflow: hidden;
    border: 0.045in solid #d8dde6; outline: 0.75pt solid #9aa3b2;
    box-shadow: inset 0 0 0 0.75pt #fff8, 0 1pt 2pt #0003;
    background:
      radial-gradient(ellipse 80% 30% at 20% 108%, #79ce4f 99%, transparent 100%),
      radial-gradient(ellipse 70% 34% at 100% 104%, #b7e95d 99%, transparent 100%),
      repeating-conic-gradient(at 50% 40%, #ffffff24 0 10deg, transparent 10deg 20deg),
      linear-gradient(#36aff8, #a7edff 65%, #fffcce); }
  .art img { position: absolute; left: 7%; bottom: -3%; width: 86%; }

  .ribbon { position: relative; z-index: 1; margin: -0.13in 0.1in 0; padding: 1.5pt 0 2.5pt; text-align: center;
    font: 400 12pt/1 "Lilita One", sans-serif; text-transform: uppercase; letter-spacing: .03em; color: #fff;
    background: #df233a; border: 1.2pt solid #142e59; border-radius: 4pt; transform: rotate(-1.5deg);
    box-shadow: inset 0 -2pt #ad1731, 0 1.2pt #142e59; text-shadow: 0 1pt #941529; }

  .move { display: grid; grid-template-columns: auto 1fr auto; align-items: center; column-gap: 0.05in; }
  .move .cost { display: flex; gap: 1pt; }
  .move-name { font: 400 10pt/1.1 "Lilita One", sans-serif; }
  .dmg { font: 400 13pt/1 "Lilita One", sans-serif; }
  .move p { grid-column: 1 / -1; margin: 1pt 0 0; font: 800 7pt/1.25 "Nunito", sans-serif; }
  .move.scan { grid-template-columns: auto 1fr; column-gap: 0.08in; padding-top: 0.04in; border-top: 0.75pt solid #142e5940; }
  .move.scan p { font-size: 6.6pt; font-weight: 700; }
  .qr { width: 0.76in; height: 0.76in; padding: 0.035in; background: #fff; border-radius: 3pt; border: 0.75pt solid #142e59; }
  .qr svg { display: block; width: 100%; height: 100%; }

  .stats { margin-top: auto; display: flex; gap: 0.05in; padding-top: 0.03in; border-top: 0.75pt solid #142e5940; }
  .stats div { display: grid; text-align: center; }
  .stats .who { flex: 1; text-align: left; min-width: 0; }
  .stats small { font: 900 4.6pt/1.2 "Nunito", sans-serif; text-transform: uppercase; letter-spacing: .06em; opacity: .7; }
  .stats b { font: 400 9.5pt/1.1 "Lilita One", sans-serif; white-space: nowrap; }
  .stats b.sm { font-size: 8pt; } .stats b.xs { font-size: 6.5pt; }
  .stats .who b { overflow: hidden; text-overflow: ellipsis; }
  .stats .code { letter-spacing: .12em; color: #d71c36; }

  .flavor { margin: 0; padding: 2pt 4pt; font: italic 700 5.4pt/1.3 "Nunito", sans-serif;
    border: 0.75pt solid #c9a01a; border-radius: 2pt; background: #fffbe6; }
  .flavor b { font-style: normal; font-weight: 900; }
  .fine { margin: 0; display: flex; justify-content: space-between; font: 800 4.4pt/1 "Nunito", sans-serif; opacity: .65; }
`;

function findChrome() {
  const paths = [process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"];
  return paths.find((p) => p && existsSync(p));
}

export async function buildCards({ guests, event = {}, site = SITE, out = "out" }) {
  mkdirSync(out + "/qr", { recursive: true });
  for (const g of guests) {
    await QRCode.toFile(`${out}/qr/${g.code}-${safe(g.kid)}.png`, site + "?c=" + g.code,
      { margin: 1, width: 600, errorCorrectionLevel: "M" });
  }
  const cards = await Promise.all(guests.map((g, i) => card(g, i, guests.length, event, site)));
  const sheets = [];
  for (let i = 0; i < cards.length; i += PER_SHEET) {
    sheets.push(`<section class="sheet">${CROPS}<div class="grid">${cards.slice(i, i + PER_SHEET).join("")}</div></section>`);
  }
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invite cards</title>
<link href="https://fonts.googleapis.com/css2?family=Lilita+One&family=Nunito:ital,wght@0,700;0,800;0,900;1,700;1,800&display=block" rel="stylesheet">
<style>${CSS}</style></head><body>${sheets.join("")}</body></html>`;
  const htmlPath = resolve(out, "cards.html");
  writeFileSync(htmlPath, html);
  console.log(`🖨️  ${guests.length} cards on ${sheets.length} sheet(s): ${out}/cards.html (QR PNGs in ${out}/qr/)`);

  // A PDF prints at true size without fiddling with browser print settings.
  const chrome = findChrome();
  if (!chrome) {
    console.log("   No Chrome found for a PDF. Print cards.html with margins: none, scale: 100%, background graphics on.");
    return;
  }
  const pdf = resolve(out, "cards.pdf");
  const r = spawnSync(chrome, ["--headless", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=10000",
    "--print-to-pdf=" + pdf, "file://" + htmlPath], { stdio: "ignore" });
  if (r.status === 0 && existsSync(pdf)) console.log(`📄 ${out}/cards.pdf: print at 100% (Actual size) on Letter card stock`);
  else console.warn("⚠️  Chrome couldn't make cards.pdf; print cards.html instead.");
}

if (import.meta.main) {
  const { values } = parseArgs({ options: {
    guests: { type: "string", default: "data/guests.csv" },
    event: { type: "string", default: "data/event.json" },
    out: { type: "string", default: "out" },
  } });
  const guests = readCsv(values.guests).filter((g) => g.kid);
  if (!guests.length) { console.error("No guests in " + values.guests); process.exit(1); }
  const missing = guests.filter((g) => !g.code).map((g) => g.kid);
  if (missing.length) { console.error("No code yet for " + missing.join(", ") + ". Run npm run cards (or seed) first."); process.exit(1); }
  for (const g of guests) g.code = g.code.toUpperCase();
  const event = existsSync(values.event) ? JSON.parse(readFileSync(values.event, "utf8")) : {};
  await buildCards({ guests, event, out: values.out });
}

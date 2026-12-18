// Load the guest list + party details into DynamoDB and make QR cards.
//   1. Fill in data/guests.csv and data/event.json (both git-ignored)
//   2. npm run seed
// Safe to re-run: existing codes and RSVPs are kept; new rows get new codes.
// Add --dry to generate codes + QR cards without touching AWS.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { randomInt } from "node:crypto";
import QRCode from "qrcode";
import { PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { db, tableName, readCsv, writeCsv, SITE } from "./lib.mjs";

const DRY = process.argv.includes("--dry");
const GUESTS = "data/guests.csv";
const EVENT = "data/event.json";
const OUT = "out";
// No 0/O, 1/I/L — easy to read off a card.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LEN = 5;

if (!existsSync(GUESTS)) {
  console.error(`Missing ${GUESTS}. Copy data/guests.example.csv to ${GUESTS} and fill it in.`);
  process.exit(1);
}

const guests = readCsv(GUESTS).filter((g) => g.kid);
const used = new Set(guests.map((g) => g.code).filter(Boolean).map((c) => c.toUpperCase()));
const newCode = () => {
  let c;
  do c = Array.from({ length: CODE_LEN }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  while (used.has(c));
  used.add(c);
  return c;
};

function limit(value, field, kid) {
  if (!value) return 0;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error(`${kid}: ${field} must be a non-negative whole number.`);
  }
  return Number(value);
}

for (const g of guests) {
  g.code = (g.code || newCode()).toUpperCase();
  // Legacy "yes" invites offered up to three siblings.
  const legacyMax = /^(y|yes|true|1|x)$/i.test(g.siblingsOk) ? "3" : "0";
  g.maxSiblings = limit(g.maxSiblings ?? legacyMax, "maxSiblings", g.kid);
  g.maxAdults = limit(g.maxAdults, "maxAdults", g.kid);
}
writeCsv(GUESTS, guests, ["kid", "maxSiblings", "maxAdults", "code", "notes"]);
console.log(`📝 ${guests.length} guests, codes saved back to ${GUESTS}`);

// ---- DynamoDB ----
if (!DRY) {
  const T = await tableName();
  for (const g of guests) {
    // Update only the name and limits, preserving any existing RSVP.
    await db.send(new UpdateCommand({
      TableName: T,
      Key: { code: g.code },
      UpdateExpression: "SET kid = :k, maxSiblings = :s, maxAdults = :a REMOVE siblingsOk",
      ExpressionAttributeValues: { ":k": g.kid, ":s": g.maxSiblings, ":a": g.maxAdults },
    }));
  }
  if (existsSync(EVENT)) {
    const details = JSON.parse(readFileSync(EVENT, "utf8"));
    await db.send(new PutCommand({ TableName: T, Item: { code: "#EVENT", details } }));
    console.log(`📅 Party details loaded from ${EVENT}`);
  } else {
    console.warn(`⚠️  No ${EVENT} — the invite page won't show date/place yet.`);
  }
  console.log(`☁️  Upserted ${guests.length} invites into ${T}`);
}

// ---- QR codes + printable cards ----
mkdirSync(`${OUT}/qr`, { recursive: true });
const safe = (s) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cards = [];
for (const g of guests) {
  const url = `${SITE}?c=${g.code}`;
  const opts = { margin: 1, width: 600, errorCorrectionLevel: "M" };
  await QRCode.toFile(`${OUT}/qr/${g.code}-${safe(g.kid)}.png`, url, opts);
  const svg = await QRCode.toString(url, { ...opts, type: "svg" });
  cards.push(`
    <div class="card">
      <div class="to">For ${esc(g.kid)}</div>
      <div class="title">Hunter turns 10! 🎉</div>
      ${svg}
      <div class="how">Scan to see details &amp; RSVP</div>
      <div class="url">${esc(SITE.replace(/^https?:\/\//, ""))}<br>code <b>${g.code}</b></div>
    </div>`);
}

writeFileSync(`${OUT}/cards.html`, `<!DOCTYPE html><html><head><meta charset="utf-8">
<title>Invite cards</title>
<style>
  @page { size: letter; margin: 0.4in; }
  body { font-family: system-ui, sans-serif; margin: 0; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.25in; }
  .card { border: 1px dashed #bbb; border-radius: 10px; padding: 0.2in; text-align: center; break-inside: avoid; }
  .card svg { width: 1.8in; height: 1.8in; }
  .to { font-size: 11pt; color: #555; }
  .title { font-size: 16pt; font-weight: 700; margin: 4px 0 6px; }
  .how { font-size: 11pt; margin-top: 4px; }
  .url { font-size: 10pt; color: #444; margin-top: 4px; letter-spacing: .02em; }
  .url b { letter-spacing: .15em; }
</style></head><body><div class="grid">${cards.join("")}</div></body></html>`);

console.log(`🖨️  ${guests.length} QR PNGs in ${OUT}/qr/ and a printable sheet at ${OUT}/cards.html`);

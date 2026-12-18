// Load the guest list + party details into DynamoDB and make QR cards.
//   1. Fill in data/guests.csv and data/event.json (both git-ignored)
//   2. npm run seed
// Safe to re-run: existing codes and RSVPs are kept; new rows get new codes.
// Add --dry to generate codes + QR cards without touching AWS.
// Cards: see scripts/cards.mjs (node scripts/cards.mjs rebuilds them alone).
import { readFileSync, existsSync } from "node:fs";
import { randomInt } from "node:crypto";
import { PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { db, tableName, readCsv, writeCsv } from "./lib.mjs";
import { buildCards } from "./cards.mjs";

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
const event = existsSync(EVENT) ? JSON.parse(readFileSync(EVENT, "utf8")) : {};
await buildCards({ guests, event, out: OUT });

// Show who's coming and save out/rsvps.csv.
//   npm run rsvps
import { mkdirSync } from "node:fs";
import { ScanCommand } from "@aws-sdk/lib-dynamodb";
import { db, tableName, writeCsv } from "./lib.mjs";

const T = await tableName();
const items = [];
let ExclusiveStartKey;
do {
  const page = await db.send(new ScanCommand({ TableName: T, ExclusiveStartKey }));
  items.push(...page.Items);
  ExclusiveStartKey = page.LastEvaluatedKey;
} while (ExclusiveStartKey);

const rows = items
  .filter((i) => i.code !== "#EVENT")
  .map((i) => {
    const r = i.rsvp || {};
    return {
      kid: i.kid,
      code: i.code,
      status: i.rsvp ? (r.going ? "YES" : "no") : "—",
      adults: r.adults ?? "",
      siblings: r.siblings ?? "",
      parent: r.parent ?? "",
      phone: r.phone ?? "",
      allergies: r.allergies ?? "",
      note: r.note ?? "",
      updated: r.at ? new Date(r.at).toLocaleString() : "",
    };
  })
  .sort((a, b) => ["YES", "no", "—"].indexOf(a.status) - ["YES", "no", "—"].indexOf(b.status) || a.kid.localeCompare(b.kid));

const yes = rows.filter((r) => r.status === "YES");
const sum = (k) => yes.reduce((n, r) => n + (Number(r[k]) || 0), 0);

console.table(rows.map(({ kid, status, adults, siblings, parent, allergies }) => ({ kid, status, adults, siblings, parent, allergies })));
console.log(`
Invited:   ${rows.length}
Replied:   ${rows.filter((r) => r.status !== "—").length}
Coming:    ${yes.length} kids + ${sum("siblings")} siblings + ${sum("adults")} adults
           = ${yes.length + sum("siblings")} kids total (plus Hunter!)
Allergies: ${yes.filter((r) => r.allergies).map((r) => `${r.kid} (${r.allergies})`).join("; ") || "none"}`);

mkdirSync("out", { recursive: true });
writeCsv("out/rsvps.csv", rows, ["kid", "code", "status", "adults", "siblings", "parent", "phone", "allergies", "note", "updated"]);
console.log("\n💾 Saved out/rsvps.csv");

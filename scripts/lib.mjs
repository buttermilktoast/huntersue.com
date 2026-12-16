// Shared helpers for seed/export scripts (run on your machine with AWS creds).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { CloudFormationClient, DescribeStacksCommand } from "@aws-sdk/client-cloudformation";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

export const STACK = process.env.STACK || "huntersue-bday26";
export const SITE = (process.env.SITE || "https://huntersue.com/bday26/").replace(/\/?$/, "/");

export const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export async function tableName() {
  const cf = new CloudFormationClient({});
  const { Stacks } = await cf.send(new DescribeStacksCommand({ StackName: STACK }));
  const out = Stacks[0].Outputs.find((o) => o.OutputKey === "TableName");
  if (!out) throw new Error(`No TableName output on stack ${STACK} — did you run npm run deploy?`);
  return out.OutputValue;
}

// Tiny CSV reader/writer (handles quoted fields with commas/quotes).
export function readCsv(path) {
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8").replace(/^﻿/, "");
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') q = false;
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

export function writeCsv(path, rows, keys) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))];
  writeFileSync(path, lines.join("\n") + "\n");
}

export const truthy = (v) => /^(y|yes|true|1|x)$/i.test(String(v || "").trim());

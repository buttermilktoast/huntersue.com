# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A public GitHub Pages site (custom domain via `CNAME`) that hosts a kid's birthday invite at `/bday26/`. The root `index.html` just redirects there. A small AWS backend (one CloudFormation stack: DynamoDB table + Lambda Function URL) checks invite codes and stores RSVPs.

The site has no build step or bundler. Run `node --test` for offline Lambda tests. The page is plain HTML/CSS/vanilla JS served as-is; `scripts/*.mjs` are Node ESM scripts run locally with the user's AWS credentials.

## Commands

```bash
npm install
npm run serve      # static server at http://localhost:8080 (open /bday26/?c=CODE)
npm run cards      # seed --dry: assign codes + build QR cards in out/, no AWS
npm run seed       # upsert guests + #EVENT row into DynamoDB, then build cards
npm run rsvps      # scan table, print summary, write out/rsvps.csv
npm run deploy     # aws cloudformation deploy + rewrite bday26/config.js
npm run teardown   # interactive; deletes the stack and ALL RSVP data
```

`deploy`, `seed`, `rsvps` and `teardown` act on real AWS resources. Env overrides: `STACK` (default `huntersue-bday26`), `ORIGINS` (CORS list for deploy; add `http://localhost:8080` to test locally), `CONCURRENCY`, `SITE` (base URL encoded in QR cards).

## Architecture

**Request flow:** `bday26/index.html` loads `config.js` (sets `window.RSVP_API`) then `app.js`. `app.js` reads `?c=CODE`, calls `GET {API}?c=CODE`, and gets back `{kid, siblingsOk, rsvp, hasEmail, event}`. The form `POST`s JSON `{c, going, adults, siblings, parent, phone, email, clearEmail, note}` to the same URL. The page shows three mutually exclusive sections (`loading` / `enter` / `invite`).

**The Lambda lives inline in `infra/template.yaml`** (`Code.ZipFile`, CommonJS, using the AWS SDK bundled in the `nodejs22.x` runtime). To change API behavior, edit the template and run `npm run deploy`. There is no separate handler file.

**`bday26/config.js` is generated** by `scripts/deploy.sh` from the stack's `ApiUrl` output and must be committed so Pages serves it. The checked-in placeholder `"REPLACE_ME"` makes the page say RSVPs aren't open yet.

**Data model:** one DynamoDB table keyed by `code`. Each invite row is `{code, kid, siblingsOk, rsvp?, receiptEmail?, nextReceipt?, lastGoing?, receiptCount?}`. A special row `code = "#EVENT"` holds `details` (party date, address, etc.), which the GET handler returns alongside the invite. `export.mjs` filters that row out.

**Privacy / security model.** Keep these invariants when changing things:
- The repo is public. Guest names, party address and RSVPs live only in DynamoDB and in git-ignored local files (`data/guests.csv`, `data/event.json`, `out/`). Event details reach the page only through the API after a valid code. Never hardcode them in HTML/JS.
- The API can't create invites: the POST uses `ConditionExpression: attribute_exists(code)`. Siblings > 0 is accepted only when the row has `siblingsOk = true`. Conditional failures return 403.
- The Lambda's IAM role allows only `GetItem`/`UpdateItem` on the table, so no Scan/Put from the public endpoint.
- SES sends only from `rsvp@huntersue.com` after a valid RSVP. Never return the saved email address in API responses or include it in CSV exports. Optional `details.giftIdeas` belongs only in the attending email.
- `app.js` builds DOM with `textContent`; `mapUrl` is linked only if it starts with `https://`.

**Seeding (`scripts/seed.mjs`)** can be re-run safely. It writes generated codes back into `data/guests.csv`, then uses `UpdateItem SET kid, siblingsOk` so existing `rsvp` attributes survive. `#EVENT` is overwritten with `PutCommand` from `data/event.json`. `scripts/lib.mjs` finds the table name from the CloudFormation stack output and has a small hand-rolled CSV reader/writer (no CSV dependency).

## Pokémon invite and temporary public preview

The header in `bday26/index.html` uses `hunter.svg` for the lettering and `birthday-team.svg` for Bagon and Pikachu.

While `SHOW_PREVIEW` is true in `app.js`, visiting `/bday26/` without a code loads `preview.js`. This temporary exception to the privacy rule makes the real party details public. Preview RSVPs stay in the browser. Use `?view=code` for the code screen or `?c=CODE` for the API flow.

**Before sending invites**, set `SHOW_PREVIEW` to false and delete `bday26/preview.js`.

## Things that must stay in sync

- **Invite code format:** seed generates 5 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O/1/I/L). The Lambda validates `/^[A-Z2-9]{4,6}$/` and the code input has `maxlength="6"`.
- **RSVP field limits** are set in three places: the HTML `maxlength`/radio/`<select>` options (adults is a 0/1 drop-off-or-staying radio, by design, to keep it a drop-off party), the Lambda's `txt()`/`num()` clamps (text 60/30/300; adults and siblings capped at 4), and the `writeCsv` column lists in `export.mjs`.
- **Event detail keys:** `DETAIL_LABELS` in `app.js` decides which `event.json` keys are shown and in what order (`date, time, place, address, dropoff, bring, rsvpBy, contact`, plus `mapUrl` for the address link). `data/event.example.json` documents them.
- **CORS:** `AllowedOrigins` on the Function URL. A new origin requires a redeploy with `ORIGINS=...`.

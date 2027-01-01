# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A public GitHub Pages site (custom domain via `CNAME`) that hosts a kid's birthday invite at `/bday26/`. The party is over, so the root `index.html` redirects to the photos at `/bday26/photos/`. The invite still opens at `/bday26/`. A small AWS backend (one CloudFormation stack: DynamoDB table + Lambda Function URL) checks invite codes and stores RSVPs.

The site has no build step or bundler. Run `node --test` for offline Lambda tests. The page is plain HTML/CSS/vanilla JS served as-is; `scripts/*.mjs` are Node ESM scripts run locally with the user's AWS credentials.

## Commands

```bash
npm install
npm run serve      # static server at http://localhost:8080 (open /bday26/?c=CODE)
npm run cards      # seed --dry: assign codes + build QR cards in out/, no AWS
node scripts/cards.mjs  # rebuild out/cards.html + cards.pdf from existing codes
npm run seed       # upsert guests + #EVENT row into DynamoDB, then build cards
npm run rsvps      # scan table, print summary, write out/rsvps.csv
npm run deploy     # aws cloudformation deploy + rewrite bday26/config.js
npm run photos     # static server at http://localhost:5173 (open /bday26/photos/, or /bday26/photos/?demo)
npm run teardown   # interactive; deletes the stack and ALL RSVP data
```

`deploy`, `seed`, `rsvps` and `teardown` act on real AWS resources. Env overrides: `STACK` (default `huntersue-bday26`), `ORIGINS` (CORS list for deploy; add `http://localhost:8080` to test locally), `CONCURRENCY`, `SITE` (base URL encoded in QR cards).

## Architecture

**Request flow:** `bday26/index.html` loads `config.js` (sets `window.RSVP_API`) then `app.js`. `app.js` reads `?c=CODE`, calls `GET {API}?c=CODE`, and gets back `{kid, canRsvp, maxSiblings, maxAdults, rsvp, hasEmail, event}`. The form `POST`s JSON `{c, going, adults, siblings, parent, phone, email, clearEmail, note}` to the same URL. The page shows three mutually exclusive sections (`loading` / `enter` / `invite`). RSVPs are closed by default. Set `canRsvp` to boolean true on a specific DynamoDB invite to reopen the form and allow submissions. Remove the attribute to close it again. Seeding preserves this flag.

**The Lambda lives inline in `infra/template.yaml`** (`Code.ZipFile`, CommonJS, using the AWS SDK bundled in the `nodejs22.x` runtime). To change API behavior, edit the template and run `npm run deploy`. There is no separate handler file.

**`bday26/config.js` is generated** by `scripts/deploy.sh` from the stack's `ApiUrl` output and must be committed so Pages serves it. The checked-in placeholder `"REPLACE_ME"` makes the page say RSVPs aren't open yet.

**Data model:** one DynamoDB table keyed by `code`. Each invite row is `{code, kid, maxSiblings, maxAdults, canRsvp?, rsvp?, receiptEmail?, nextReceipt?, lastGoing?, receiptCount?}`. A special row `code = "#EVENT"` holds `details` (party date, address, etc.), which the GET handler returns alongside the invite. `export.mjs` filters that row out.

**Privacy / security model.** Keep these invariants when changing things:
- The repo is public. Guest names, party address and RSVPs live only in DynamoDB and in git-ignored local files (`data/guests.csv`, `data/event.json`, `out/`). Event details reach the page only through the API after a valid code. Never hardcode them in HTML/JS.
- The API checks that the code exists, the invite is open and guest counts fit the stored limits in the same conditional write. Conditional failures return 403.
- The Lambda's IAM role allows only `GetItem`/`UpdateItem` on the table, so no Scan/Put from the public endpoint.
- SES sends only from `rsvp@huntersue.com` after a valid RSVP. Never return the saved email address in API responses or include it in CSV exports. Optional `details.giftIdeas` belongs only in the attending email.
- `app.js` builds DOM with `textContent`; `mapUrl` is linked only if it starts with `https://`.

**Seeding (`scripts/seed.mjs`)** can be re-run safely. It writes generated codes and limits back into `data/guests.csv`, then updates the name and limits while preserving existing RSVPs. Both seed and Lambda interpret legacy `siblingsOk=true` as three siblings and missing adult limits as zero. `#EVENT` is overwritten with `PutCommand` from `data/event.json`. `scripts/lib.mjs` finds the table name from the CloudFormation stack output and has a small hand-rolled CSV reader/writer (no CSV dependency).

## Pokémon invite

The header in `bday26/index.html` uses `hunter.svg` for the lettering and `birthday-team.svg` for Bagon and Pikachu.

`/bday26/` shows the code form. QR cards and private email update links use `?c=CODE` to look up the invite directly through the API.

## Party photos (`/bday26/photos/`)

The party photos as trading cards, in the invite's style. Photos are picked in the MerryRoll app (`../merryroll`) and stay in its private storage. Plain ES modules, no build step.

- `config.js` names the album (`name/album` from its MerryRoll link). `main.js` GETs `{API}/project-card/{ALBUM}`, gets `{locked: true}`, and `code-entry.js` POSTs the code in the body, never in the URL. Photo links in the answer expire after an hour. The album code is separate from the RSVP invite codes.
- `index.html` has the page's words and reuses `../hunter.svg` and `../birthday-team.svg`. `style.css` copies the invite's sky, hills, ribbon and panel from `../style.css`, so change both to keep them matching. `cards.js` builds the cards and their colors (`TYPES`). `viewer/` opens one photo or video. Captions come from the app.
- `?demo` shows a painted party without a code.
- Never commit the album code, a photo or a photo link. Before the code is right, show only what the invite already makes public: no album title, captions or counts.
- The API only answers allowed origins: `AllowedOrigins` in MerryRoll's `api/template.yaml`. Port 5173 is allowed for local work; 8080 isn't.

## Printed cards

`scripts/cards.mjs` lays out 2.5" × 3.5" trading-card-style invites, nine per Letter sheet with no gaps and with crop marks, and prints `out/cards.pdf` with headless Chrome when it can find Chrome. A card shows the guest name, QR code, typed code and site URL. From `event.json` it shows only `date`, `time` and `rsvpBy`, never the address.

## Things that must stay in sync

- **Invite code format:** seed generates 5 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O/1/I/L). The Lambda validates `/^[A-Z2-9]{4,6}$/` and the code input has `maxlength="6"`.
- **RSVP field limits** use HTML `maxlength` and Lambda `txt()` for text (60/30/300). The page builds the guest menus from `maxAdults` and `maxSiblings`, hiding each at zero. Lambda validates non-negative integers and checks the invite limits.
- **Event detail keys:** `DETAIL_LABELS` in `app.js` decides which `event.json` keys are shown and in what order (`date, time, place, address, dropoff, bring, contact`, plus `mapUrl` for the address link). The original `rsvpBy` deadline stays off the page for late RSVPs. `data/event.example.json` documents them.
- **CORS:** `AllowedOrigins` on the Function URL. A new origin requires a redeploy with `ORIGINS=...`.

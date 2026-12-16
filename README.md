# huntersue.com

Hunter's site. Right now: his 10th birthday invite at **huntersue.com/bday26** (the root redirects there).

```
GitHub Pages  →  the invite page (this repo, static)
Lambda URL    →  checks the invite code, saves RSVPs
DynamoDB      →  guest list + RSVPs + party details
```

Each invited kid gets a QR card with a short code (`huntersue.com/bday26/?c=K7P2Q`).
The page only shows anything after a valid code, and the API **can't create new kids**:
RSVPs only update rows you seeded. Siblings are allowed only on invites you mark `siblingsOk`.

The guest list, party address and RSVPs live in DynamoDB, so nothing private is in this public repo.
(`data/guests.csv`, `data/event.json` and `out/` are git-ignored.)

## Setup (one time)

Needs Node 18+, the AWS CLI logged in, and a default region set.

```bash
npm install
npm run deploy          # creates the CloudFormation stack, writes bday26/config.js
git add bday26/config.js && git commit -m "Point invite at API" && git push
```

**GitHub Pages:** repo Settings → Pages → Deploy from branch → `main` / root.
Custom domain is set by the `CNAME` file. Then tick **Enforce HTTPS**.

**DNS** (at your registrar):

| Type  | Name | Value |
|-------|------|-------|
| A     | @    | 185.199.108.153 |
| A     | @    | 185.199.109.153 |
| A     | @    | 185.199.110.153 |
| A     | @    | 185.199.111.153 |
| CNAME | www  | buttermilktoast.github.io |

## Guest list + cards

```bash
cp data/guests.example.csv data/guests.csv     # one row per kid (first names)
cp data/event.example.json data/event.json     # date, place, address, etc.
npm run seed                                   # assigns codes, loads Dynamo, makes cards
open out/cards.html                            # print it (2 cards per row)
```

- Re-run `npm run seed` anytime. Existing codes and RSVPs are kept, and new rows get new codes.
- Fix a name or flip `siblingsOk` in the CSV and re-seed. The kid keeps the same code.
- Change party details in `event.json` and re-seed. The page updates instantly.
- `npm run cards` makes codes and cards without touching AWS.

## Who's coming

```bash
npm run rsvps     # table + totals + allergies, saves out/rsvps.csv
```

## Test locally

```bash
ORIGINS="https://huntersue.com,http://localhost:8080" npm run deploy
npm run serve     # http://localhost:8080/bday26/?c=YOURCODE
```

## Tear down

```bash
npm run rsvps      # keep a copy first
npm run teardown   # deletes the stack: table, Lambda, URL, role, logs
```

Optional: `CONCURRENCY=2 npm run deploy` caps simultaneous Lambda runs.
This only works if your account has spare concurrency.

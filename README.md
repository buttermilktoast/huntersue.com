# huntersue.com

Hunter's site. Right now: his 10th birthday invite at **huntersue.com/bday26** (the root redirects there).

```
GitHub Pages  →  the invite page (this repo, static)
Lambda URL    →  checks the invite code, saves RSVPs
DynamoDB      →  guest list + RSVPs + party details
```

Each invited kid gets a QR card with a short code (`huntersue.com/bday26/?c=K7P2Q`).
The API requires a valid code and **can't create new kids**.
RSVPs only update rows you seeded. Siblings are allowed only on invites you mark `siblingsOk`.

**Temporary public preview** — `/bday26/` shows a sample invite with the real party details and lets you try the form without saving an RSVP. Use `/bday26/?view=code` to see the code screen. Before sending invites, set `SHOW_PREVIEW` to false in `bday26/app.js` and delete `bday26/preview.js`.

The guest list and saved RSVPs live in DynamoDB.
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

## Email confirmations

Families can enter an optional email address to receive confirmations of their RSVP and changes, including declines. The saved address stays on the invite in DynamoDB. The page shows a checkbox to reuse it. Uncheck it to replace the address or clear it by leaving the field blank when saving. The guest export excludes these addresses.

The Lambda sends through SES from `rsvp@huntersue.com`. Verify the domain and enable production sending in the same AWS region as the stack. The HTML and text versions both direct families to enter their code to make changes. The public preview sends nothing.

For attending families the receipt uses the party details from `data/event.json`. Add an optional `giftIdeas` string there for an email-only paragraph and run `npm run seed` to update the event. Leave the key out to omit gifts. Declines receive a shorter acknowledgment.

The RSVP saves before the send attempt. A one-minute cooldown limits repeated emails for the same attendance choice. Switching between attending and declining bypasses the cooldown. Each invite allows up to ten send attempts. Run `node --test` for local tests with simulated DynamoDB and SES.

## Who's coming

```bash
npm run rsvps     # table + totals, saves out/rsvps.csv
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

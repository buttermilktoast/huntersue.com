// Run the inline Lambda offline. No AWS credentials, network or real recipients.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const template = readFileSync(new URL("../infra/template.yaml", import.meta.url), "utf8");
const code = template.split("ZipFile: |\n")[1].split("\n  FnUrl:")[0].replace(/^ {10}/gm, "");
const email = "parent+receipt@example.com";

function setup({ rejectSave, limit, failMail } = {}) {
  const sent = [];
  const invite = { kid: "Test Kid", canRsvp: true };
  const details = { date: "Wednesday", place: "A & B", giftIdeas: "<fictional gift>" };
  const conditional = () => { throw Object.assign(new Error(), { name: "ConditionalCheckFailedException" }); };
  class Command { constructor(input) { this.input = input; } }
  class GetCommand extends Command {}
  class UpdateCommand extends Command {}
  const db = { async send(command) {
    const input = command.input;
    if (command instanceof GetCommand) {
      return { Item: structuredClone(input.Key.code === "#EVENT" ? { details } : invite) };
    }
    const values = input.ExpressionAttributeValues;
    if (values[":r"]) {
      const condition = input.ConditionExpression;
      assert.match(condition, /^attribute_exists\(#k\) AND canRsvp = :yes/);
      assert.equal(values[":yes"], true);
      if (rejectSave || invite.canRsvp !== values[":yes"]) conditional();
      for (const [field, max] of [["adults", "maxAdults"], ["siblings", "maxSiblings"]]) {
        const count = values[":r"][field];
        if (!count) continue;
        assert.ok(condition.includes(`${max} >= :${field}`));
        assert.equal(values[":" + field], count);
        const legacy = field === "siblings" && condition.includes("attribute_not_exists(maxSiblings) AND siblingsOk = :yes")
          && invite.maxSiblings === undefined && values[":yes"] === true && invite.siblingsOk === true;
        if (!legacy && !(invite[max] >= count)) conditional();
      }
      invite.rsvp = values[":r"];
      if (values[":email"]) invite.receiptEmail = values[":email"];
      if (input.UpdateExpression.includes("REMOVE receiptEmail")) delete invite.receiptEmail;
      return { Attributes: invite };
    }
    if (limit) conditional();
    assert.equal(values[":at"], invite.rsvp.at);
    assert.equal(values[":going"], invite.rsvp.going);
  } };
  class SESClient {
    async send(command) {
      assert.ok(invite.rsvp);
      if (failMail) throw new Error("Mail failed");
      sent.push(command.input);
    }
  }
  const sdk = { DynamoDBClient: class {}, DynamoDBDocumentClient: { from: () => db },
    GetCommand, UpdateCommand, SESClient, SendEmailCommand: Command };
  const exports = {};
  runInNewContext(code, { exports, require: () => sdk, process: { env: {} }, AbortSignal,
    console: { warn() {}, error: console.error } });
  async function request(params) {
    const res = await exports.handler({
      requestContext: { http: { method: params ? "POST" : "GET" } },
      queryStringParameters: { c: "ABCD2" },
      body: JSON.stringify({ c: "ABCD2", going: true, note: "Private note", ...params }),
    });
    return { status: res.statusCode, ...JSON.parse(res.body) };
  }
  return { request, sent, invite };
}

test("only explicitly reopened invites can RSVP, even with a stale form", async () => {
  const { request, sent, invite } = setup();
  delete invite.canRsvp;
  assert.equal((await request()).canRsvp, false);
  assert.equal((await request({ canRsvp: true, email })).status, 403);
  assert.equal(invite.rsvp, undefined);

  invite.canRsvp = true;
  assert.equal((await request()).canRsvp, true);
  assert.equal((await request({})).status, 200);
  invite.canRsvp = false;
  assert.equal((await request({ going: false, email })).status, 403);
  const closed = await request();
  assert.equal(closed.canRsvp, false);
  assert.equal(closed.rsvp.going, true);
  assert.equal(closed.event.date, "Wednesday");
  assert.equal(sent.length, 0);
});

test("optional address, invalid input and rejected saves never send", async () => {
  const { request, sent } = setup();
  assert.equal((await request({})).status, 200);
  for (const bad of ["missing@", "a@b.com,b@c.com", "a@b.com\nBcc:x@y.com", [email]]) {
    assert.equal((await request({ email: bad })).status, 400);
  }
  assert.equal(sent.length, 0);
  const denied = setup({ rejectSave: true });
  assert.equal((await denied.request({ email })).status, 403);
  assert.equal(denied.sent.length, 0);
});

test("opt-in, private saved address, attendance change, replacement and opt-out", async () => {
  const { request, sent, invite } = setup();
  invite.maxSiblings = 2;
  const saved = await request({ email, siblings: 2 });
  assert.equal(saved.confirmation, "sent");
  const loaded = await request();
  assert.equal(loaded.hasEmail, true);
  assert.doesNotMatch(JSON.stringify([saved, loaded]), /@example|fictional gift/);
  assert.equal((await request({ going: false })).confirmation, "sent");
  assert.equal(sent[1].Destination.ToAddresses[0], email);
  const yes = sent[0].Message.Body;
  assert.match(yes.Html.Data, /A &amp; B/);
  assert.match(yes.Html.Data, /&lt;fictional gift&gt;/);
  assert.match(yes.Text.Data, /A & B/);
  for (const version of ["Html", "Text"]) {
    assert.match(yes[version].Data, /Siblings coming/);
    const no = sent[1].Message.Body[version].Data;
    assert.match(no, /can’t make it/);
    assert.doesNotMatch(no, /Wednesday|fictional gift/);
    for (const body of [yes[version].Data, no]) {
      const link = "https://huntersue.com/bday26/?c=ABCD2";
      assert.ok(body.includes(version === "Html" ? `href="${link}"` : "Update RSVP: " + link));
      assert.doesNotMatch(body.replace(link, ""), /ABCD2|Test Kid|Private note|\bPlan\b|invite card|view=code/);
    }
  }
  await request({ email: "new@example.com" });
  assert.equal(sent[2].Destination.ToAddresses[0], "new@example.com");
  assert.equal((await request({ clearEmail: true })).hasEmail, false);
  await request({ going: false });
  assert.equal(sent.length, 3);
});

test("invite limits apply independently, including after a change and on declines", async () => {
  const { request, sent, invite } = setup();
  Object.assign(invite, { maxAdults: 2, maxSiblings: 5 });
  const loaded = await request();
  assert.equal(loaded.maxAdults, 2);
  assert.equal(loaded.maxSiblings, 5);
  const saved = await request({ adults: 2, siblings: 5 });
  assert.equal(saved.rsvp.adults, 2);
  assert.equal(saved.rsvp.siblings, 5);
  for (const counts of [{ adults: 3 }, { siblings: 6 }]) {
    assert.equal((await request({ email, ...counts })).status, 403);
  }
  invite.maxAdults = invite.maxSiblings = 0;
  assert.equal((await request({ adults: 1 })).status, 403);
  assert.equal((await request({ siblings: 1 })).status, 403);
  assert.equal(invite.rsvp.siblings, 5);
  assert.equal(sent.length, 0);
  const declined = await request({ going: false, adults: 2, siblings: 5 });
  assert.equal(declined.rsvp.adults, 0);
  assert.equal(declined.rsvp.siblings, 0);
});

test("legacy sibling permissions apply only until a numeric limit is set", async () => {
  const { request, invite } = setup();
  assert.equal((await request()).maxAdults, 0);
  assert.equal((await request()).maxSiblings, 0);
  assert.equal((await request({ siblings: 1 })).status, 403);
  invite.siblingsOk = true;
  assert.equal((await request()).maxSiblings, 3);
  assert.equal((await request({ siblings: 3 })).status, 200);
  assert.equal((await request({ siblings: 4 })).status, 403);
  invite.maxSiblings = 0;
  assert.equal((await request()).maxSiblings, 0);
  assert.equal((await request({ siblings: 1 })).status, 403);
});

test("invalid guest counts never save or trigger email", async () => {
  const { request, sent, invite } = setup();
  for (const value of [-1, 1.5, "2", true]) {
    assert.equal((await request({ email, adults: value })).status, 400);
    assert.equal((await request({ email, siblings: value })).status, 400);
  }
  assert.equal(invite.rsvp, undefined);
  assert.equal(sent.length, 0);
});

test("mail errors and rate limits do not roll back the RSVP", async () => {
  for (const [options, result] of [[{ failMail: true }, "failed"], [{ limit: true }, "limited"]]) {
    const { request, invite } = setup(options);
    const res = await request({ email });
    assert.equal(res.status, 200);
    assert.equal(res.confirmation, result);
    assert.equal(invite.rsvp.going, true);
  }
});

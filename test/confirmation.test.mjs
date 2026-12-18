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
  const invite = { kid: "Test Kid" };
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
      assert.match(input.ConditionExpression, /attribute_exists/);
      if (rejectSave) conditional();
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
  const { request, sent } = setup();
  const saved = await request({ email });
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
    assert.match(yes[version].Data, /Update RSVP/);
    assert.doesNotMatch(yes[version].Data, /ABCD2|Test Kid|Private note/);
    const no = sent[1].Message.Body[version].Data;
    assert.match(no, /can’t make it/);
    assert.doesNotMatch(no, /Wednesday|fictional gift/);
  }
  await request({ email: "new@example.com" });
  assert.equal(sent[2].Destination.ToAddresses[0], "new@example.com");
  assert.equal((await request({ clearEmail: true })).hasEmail, false);
  await request({ going: false });
  assert.equal(sent.length, 3);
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

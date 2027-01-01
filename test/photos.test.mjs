import test from "node:test";
import assert from "node:assert/strict";
import { arrange } from "../bday26/photos/cards.js";

const up = (id) => ({ id, w: 3, h: 4 }), wide = (id) => ({ id, w: 4, h: 3 });
const order = (photos) => arrange(photos).map((p) => p.id).join("");

test("the next upright photo moves up to fill the gap beside one", () => {
  assert.equal(order([up("a"), wide("b"), up("c"), up("d")]), "acbd");
  assert.equal(order([wide("a"), up("b"), up("c"), wide("d")]), "abcd");
});

test("every photo is kept when no upright photo is left to fill a gap", () => {
  assert.equal(order([up("a"), wide("b"), wide("c")]), "abc");
  assert.equal(order([]), "");
});

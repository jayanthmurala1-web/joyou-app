import { test } from "node:test";
import assert from "node:assert/strict";
import { FactPatch, NewFact } from "./facts.ts";

test("NewFact validates input at the trust boundary", () => {
  assert.equal(NewFact.safeParse({ text: "React", kind: "skill" }).success, true);
  assert.equal(NewFact.safeParse({ text: "  ", kind: "skill" }).success, false);
  assert.equal(NewFact.safeParse({ text: "x".repeat(501), kind: "skill" }).success, false);
  assert.equal(NewFact.safeParse({ text: "x", kind: "hobby" }).success, false);
  // A client can't smuggle in someone else's userId.
  assert.equal(NewFact.safeParse({ text: "x", kind: "skill", userId: "abc" }).success, false);
});

test("FactPatch needs at least one field", () => {
  assert.equal(FactPatch.safeParse({}).success, false);
  assert.equal(FactPatch.safeParse({ text: "new" }).success, true);
});

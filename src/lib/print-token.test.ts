import { test } from "node:test";
import assert from "node:assert/strict";
import { signPrint, verifyPrint } from "./print-token.ts";

const key = "test-key", claim = { u: "u1", j: "greenhouse:acme:1", e: 2_000 };

test("a genuine, unexpired token verifies", () => {
  assert.deepEqual(verifyPrint(signPrint(claim, key), key, 1_000), claim);
});

test("expired, forged, tampered and malformed tokens are refused", () => {
  const t = signPrint(claim, key);
  assert.equal(verifyPrint(t, key, 2_000), null, "expired exactly at e");
  assert.equal(verifyPrint(t, "other-key", 1_000), null, "wrong key");
  const [body, sig] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ ...claim, u: "someone-else" })).toString("base64url");
  assert.equal(verifyPrint(`${forged}.${sig}`, key, 1_000), null, "claim changed, signature kept");
  assert.equal(verifyPrint(`${body}.x${sig}`, key, 1_000), null, "bad signature");
  for (const bad of ["", "abc", "a.b.c", `${body}.`, ".sig"]) assert.equal(verifyPrint(bad, key, 1_000), null, bad);
});

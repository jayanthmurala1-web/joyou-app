import { test } from "node:test";
import assert from "node:assert/strict";
import { safeDest } from "./safeDest.ts";

test("safeDest keeps same-site paths and blocks other sites", () => {
  assert.equal(safeDest(null), "/start");
  assert.equal(safeDest("/oauth/authorize?client_id=a"), "/oauth/authorize?client_id=a");
  assert.equal(safeDest("https://joyou.app/jobs", "https://joyou.app"), "/jobs");
  for (const bad of ["https://evil.com/x", "//evil.com", "javascript:alert(1)"]) assert.equal(safeDest(bad, "https://joyou.app"), "/start");
  // Whatever comes in, the result is a path on our own site that can't be read as another host.
  for (const odd of ["/\evil.com", "/%2F%2Fevil.com", "///evil.com"]) {
    const out = safeDest(odd, "https://joyou.app");
    assert.ok(out.startsWith("/") && !out.startsWith("//") && !out.startsWith("/\\"), out);
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanUsername, platformById } from "./platforms.ts";

test("cleanUsername accepts bare names and pasted profile URLs", () => {
  assert.equal(cleanUsername("jdoe"), "jdoe");
  assert.equal(cleanUsername("https://leetcode.com/u/jdoe/"), "jdoe");
  assert.equal(cleanUsername("https://medium.com/@jane"), "jane");
  assert.equal(cleanUsername("  https://stackoverflow.com/users/22656 "), "22656");
});

test("username patterns reject junk before any network call", () => {
  assert.equal(platformById("stackoverflow")!.user.test("22656"), true);
  assert.equal(platformById("stackoverflow")!.user.test("jon"), false);
  assert.equal(platformById("gitlab")!.user.test("a/b"), false);
  assert.equal(platformById("devto")!.user.test("ben"), true);
});


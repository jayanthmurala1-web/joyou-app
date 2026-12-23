import { test } from "node:test";
import assert from "node:assert/strict";
import { GRANT_MAX_MS, issueTokens, rotateRefresh, type TokenStore } from "./oauth-core.ts";

// In-memory stand-in for the oauth_tokens collection. findOneAndUpdate returns the row as it was BEFORE the update, like Mongo.
function fakeStore() {
  const rows = new Map<string, Record<string, unknown>>();
  const store: TokenStore = {
    async insertMany(xs) { for (const x of xs) rows.set(x._id, { ...x }); },
    async findOneAndUpdate(f, u) {
      const r = rows.get(f._id);
      if (!r || r.type !== f.type) return null;
      const before = { ...r };
      Object.assign(r, u.$set);
      return before as never;
    },
    async deleteMany(f) { for (const [k, r] of rows) if (r.userId === f.userId && r.clientId === f.clientId) rows.delete(k); },
  };
  return { store, rows };
}

test("a refresh token works once, and reusing it revokes the whole grant", async () => {
  const { store, rows } = fakeStore();
  const first = await issueTokens(store, "u1", "c1");
  const second = await rotateRefresh(store, { refresh_token: first.refresh_token, client_id: "c1" });
  assert.ok(second, "first use succeeds");
  assert.equal(await rotateRefresh(store, { refresh_token: first.refresh_token, client_id: "c1" }), null, "reuse is refused");
  assert.equal(rows.size, 0, "reuse deletes every token for that user+app, including the newest");
  assert.equal(await rotateRefresh(store, { refresh_token: second.refresh_token, client_id: "c1" }), null, "the thief's fresh token is dead too");
});

test("a refresh token from another app, an unknown token, or an expired grant is refused", async () => {
  const { store } = fakeStore();
  const t = await issueTokens(store, "u1", "c1");
  assert.equal(await rotateRefresh(store, { refresh_token: t.refresh_token, client_id: "other" }), null);
  assert.equal(await rotateRefresh(store, { refresh_token: "nope" }), null);
  assert.equal(await rotateRefresh(store, {}), null);
  const old = await issueTokens(store, "u2", "c1", new Date(Date.now() - GRANT_MAX_MS - 1000));
  assert.equal(await rotateRefresh(store, { refresh_token: old.refresh_token, client_id: "c1" }), null);
});

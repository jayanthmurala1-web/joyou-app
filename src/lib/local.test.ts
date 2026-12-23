import { test } from "node:test";
import assert from "node:assert/strict";
import { isLocalHost, isLocalMode } from "./local.ts";

test("isLocalHost: only this computer", () => {
  for (const h of ["localhost:3000", "localhost", "127.0.0.1:3000", "[::1]:3000", "LOCALHOST:3000"]) assert.equal(isLocalHost(h), true, h);
  for (const h of ["192.168.1.5:3000", "evil.com", "localhost.evil.com", "127.0.0.1.evil.com:3000", "evil.com:3000", "", null]) assert.equal(isLocalHost(h), false, String(h));
});

test("isLocalMode: off by default, on with JOYOU_LOCAL=1, and refuses to run on Vercel", () => {
  const was = { l: process.env.JOYOU_LOCAL, v: process.env.VERCEL };
  try {
    delete process.env.JOYOU_LOCAL; delete process.env.VERCEL;
    assert.equal(isLocalMode(), false);
    process.env.JOYOU_LOCAL = "1";
    assert.equal(isLocalMode(), true);
    process.env.VERCEL = "1";
    assert.throws(() => isLocalMode(), /never be set on Vercel/);
    delete process.env.JOYOU_LOCAL; // hosted site: VERCEL set, local mode off, no error
    assert.equal(isLocalMode(), false);
  } finally {
    for (const [k, v] of [["JOYOU_LOCAL", was.l], ["VERCEL", was.v]] as const) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
});

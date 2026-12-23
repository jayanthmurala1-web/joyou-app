import { test } from "node:test";
import assert from "node:assert/strict";
import { streakStats } from "./streak.ts";

const now = new Date(2026, 10, 6, 15);
const ago = (n: number, h = 12) => new Date(2026, 10, 6 - n, h);

test("streak counts days in a row up to today", () => {
  assert.deepEqual([streakStats([ago(0), ago(1), ago(1, 9), ago(2), ago(5)], now)].map(s => [s.current, s.best, s.today]), [[3, 3, true]]);
});
test("streak survives until today is over, then breaks", () => {
  assert.equal(streakStats([ago(1), ago(2)], now).current, 2);
  assert.equal(streakStats([ago(2), ago(3)], now).current, 0);
});
test("best streak remembers older runs", () => {
  const s = streakStats([ago(10), ago(11), ago(12), ago(13), ago(0)], now);
  assert.deepEqual([s.current, s.best], [1, 4]);
  assert.equal(streakStats([], now).current, 0);
});

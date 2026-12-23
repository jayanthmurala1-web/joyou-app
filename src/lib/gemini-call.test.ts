import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "@google/genai";
import { withFallback } from "./gemini-call.ts";

test("withFallback: a wrong key is not retried; a busy model switches to lite for 5 minutes, then main is tried again", async () => {
  let t = 1000, used: string[] = [];
  const run = (fail?: Error) => { used = []; return withFallback(async m => { used.push(m); if (fail && !m.endsWith("lite")) throw fail; return m; }, () => t); };
  await assert.rejects(run(new ApiError({ status: 400, message: "bad key" })));
  assert.deepEqual(used, ["gemini-3.5-flash"]);
  await run(new ApiError({ status: 503, message: "high demand" }));
  assert.deepEqual(used, ["gemini-3.5-flash", "gemini-3.5-flash-lite"]);
  await run();
  assert.deepEqual(used, ["gemini-3.5-flash-lite"]);
  t += 5 * 60_000;
  await run(Object.assign(new Error("This operation was aborted"), { name: "AbortError" }));
  assert.deepEqual(used, ["gemini-3.5-flash", "gemini-3.5-flash-lite"]);
  const busy = new ApiError({ status: 503, message: "high demand" });
  assert.equal(await withFallback(async m => { if (m !== "gemini-3.1-flash-lite") throw busy; return m; }, () => t), "gemini-3.1-flash-lite");
  await assert.rejects(withFallback(async () => { throw busy; }, () => t)); // all busy: the caller hears about it
});

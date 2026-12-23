import test from "node:test";
import assert from "node:assert/strict";
import { isAiProvider, keyShapeProblem, last4 } from "./ai-keys-core.ts";

const gem = "AIzaSyA1234567890abcdefghijklmnopqrstu";
const oai = "sk-proj-1234567890abcdefghijklmnop";
const ant = "sk-ant-api03-1234567890abcdefghijklmnop";

test("each provider accepts its own key", () => {
  assert.equal(keyShapeProblem("gemini", gem), undefined);
  assert.equal(keyShapeProblem("openai", oai), undefined);
  assert.equal(keyShapeProblem("claude", ant), undefined);
});

test("a key in the wrong provider's field is named", () => {
  assert.match(keyShapeProblem("openai", ant)!, /Anthropic/); // sk-ant- also starts with sk-, so it must not read as OpenAI
  assert.match(keyShapeProblem("claude", oai)!, /OpenAI/);
  assert.match(keyShapeProblem("openai", gem)!, /Gemini/);
});

test("junk is rejected, unfamiliar formats are not", () => {
  assert.ok(keyShapeProblem("gemini", "short"));
  assert.ok(keyShapeProblem("gemini", `${gem} extra words`));
  assert.equal(keyShapeProblem("gemini", "x".repeat(30)), undefined);
});

test("only the last 4 characters are ever shown", () => {
  assert.equal(last4(`  ${gem}  `), gem.slice(-4));
  assert.ok(isAiProvider("claude") && !isAiProvider("mistral"));
});

import { normalizeBaseUrl, reachableBaseUrl, LOCAL_ONLY } from "./ai-keys-core.ts";
import { PLACEHOLDER_CLIENT, authorizeUrl, parseCallback } from "./chatgpt-core.ts";

test("local server addresses: http(s) only, no secrets in the URL", () => {
  assert.equal(normalizeBaseUrl(" http://localhost:11434/v1/ "), "http://localhost:11434/v1");
  for (const bad of ["ftp://x/v1", "file:///etc/passwd", "http://u:p@host/v1", "http://h/v1?key=1", "http://h/v1#x", "not a url", ""]) assert.equal(normalizeBaseUrl(bad), undefined, bad);
  assert.deepEqual([...LOCAL_ONLY], ["compatible", "chatgpt"]);
});

const redirect = new URL("http://127.0.0.1:1455/auth/callback");
test("ChatGPT sign-in URL carries PKCE, state and the local redirect", () => {
  const u = new URL(authorizeUrl({ redirect: redirect.href, state: "S", nonce: "N", verifier: "V", hostId: "h" }));
  assert.equal(u.origin, "https://auth.openai.com");
  assert.equal(u.searchParams.get("redirect_uri"), redirect.href);
  assert.equal(u.searchParams.get("code_challenge_method"), "S256");
  assert.equal(u.searchParams.get("state"), "S");
  assert.equal(u.searchParams.get("client_id"), PLACEHOLDER_CLIENT);
  assert.ok(!u.toString().includes("V&") && u.searchParams.get("code_challenge") !== "V"); // the verifier itself is never sent
});

test("ChatGPT callback: only an exact, complete answer is accepted", () => {
  const cb = (q: string, base = redirect.href) => new URL(`${base}?${q}`);
  assert.deepEqual(parseCallback(cb("state=S&code=C&client_id=app_1"), redirect, "S"), { code: "C", clientId: "app_1" });
  const refused = (q: string, base?: string) => assert.ok("error" in parseCallback(cb(q, base), redirect, "S"), q);
  refused("state=WRONG&code=C&client_id=app_1");
  refused("code=C&client_id=app_1");                        // no state
  refused("state=S&state=S&code=C&client_id=app_1");        // repeated parameter
  refused("state=S&code=C&code=D&client_id=app_1");
  refused("state=S&code=C");                                // no client id
  refused(`state=S&code=C&client_id=${PLACEHOLDER_CLIENT}`); // still the placeholder
  refused("state=S&error=access_denied");                   // user said no
  refused("state=S&code=C&client_id=app_1", "http://127.0.0.1:1455/other");
  refused("state=S&code=C&client_id=app_1", "http://evil.test:1455/auth/callback");
});

import { fromResponsesOutput, pickModel, toResponsesInput } from "./chatgpt-core.ts";

test("ChatGPT Responses API: history goes in, tool calls and text come out", () => {
  const input = toResponsesInput([
    { role: "user", text: "hi" },
    { role: "model", calls: [{ id: "c1", name: "get_profile", args: {} }], raw: [{ type: "function_call", call_id: "c1", name: "get_profile", arguments: "{}" }] },
    { role: "tool", results: [{ id: "c1", name: "get_profile", output: "done" }] },
    { role: "model", text: "earlier answer from the page" },
  ]);
  assert.deepEqual(input, [
    { role: "user", content: "hi" },
    { type: "function_call", call_id: "c1", name: "get_profile", arguments: "{}" }, // replayed as returned
    { type: "function_call_output", call_id: "c1", output: "done" },
    { role: "assistant", content: "earlier answer from the page" },
  ]);
  const call = fromResponsesOutput([{ type: "reasoning" }, { type: "function_call", call_id: "c2", name: "x", arguments: "{\"a\":1}" }]);
  assert.deepEqual(call.calls, [{ id: "c2", name: "x", args: { a: 1 } }]);
  assert.equal(call.text, undefined);
  const say = fromResponsesOutput([{ type: "message", content: [{ type: "output_text", text: "Hel" }, { type: "output_text", text: "lo" }] }]);
  assert.equal(say.text, "Hello");
  assert.deepEqual(fromResponsesOutput([{ type: "function_call", call_id: "c", name: "x", arguments: "not json" }]).calls![0].args, {});
});

test("model pick prefers the newest 'sol', else the first listed", () => {
  assert.equal(pickModel(["gpt-6-mini", "gpt-6-sol", "gpt-6.2-sol"]), "gpt-6.2-sol");
  assert.equal(pickModel(["alpha", "beta"]), "alpha");
  assert.equal(pickModel([]), undefined);
});

import { parseResponsesStream } from "./chatgpt-core.ts";

const sse = (...events: object[]) => events.map(e => `event: x\ndata: ${JSON.stringify(e)}\n\n`).join("");
test("ChatGPT event stream: finished items are collected even when response.completed is empty", () => {
  const items = parseResponsesStream(sse(
    { type: "response.created" },
    { type: "response.output_item.done", item: { type: "reasoning", encrypted_content: "x" } },
    { type: "response.output_item.done", item: { type: "function_call", call_id: "c1", name: "get_profile", arguments: "{}" } },
    { type: "response.completed", response: { output: [] } },
  ) + "data: [DONE]" + "\n\n");
  assert.equal(items.length, 2);
  assert.equal(fromResponsesOutput(items).calls![0].name, "get_profile");
});

test("ChatGPT event stream: a failed run or an empty stream throws", () => {
  assert.throws(() => parseResponsesStream(sse({ type: "response.failed", response: { error: { message: "quota" } } })), /quota/);
  assert.throws(() => parseResponsesStream(sse({ type: "error", message: "boom" })), /boom/);
  assert.throws(() => parseResponsesStream(""), /without an answer/);
});

test("reachableBaseUrl swaps only a loopback host, and only when an alias is set", () => {
  assert.equal(reachableBaseUrl("http://localhost:11434/v1", "host.docker.internal"), "http://host.docker.internal:11434/v1");
  assert.equal(reachableBaseUrl("http://127.0.0.1:1234/v1", "host.docker.internal"), "http://host.docker.internal:1234/v1");
  assert.equal(reachableBaseUrl("http://localhost.example.com/v1", "host.docker.internal"), "http://localhost.example.com/v1");
  assert.equal(reachableBaseUrl("http://localhost:11434/v1", ""), "http://localhost:11434/v1");
});

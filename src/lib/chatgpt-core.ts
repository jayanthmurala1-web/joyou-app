import { createHash, randomBytes } from "node:crypto";

// "Sign in with ChatGPT": a standard OAuth + PKCE sign-in against auth.openai.com. After it, the access token is used as the
// bearer for api.openai.com/v1, so the user's ChatGPT plan pays instead of an API key.
// Flow design follows n8n's Nod (https://github.com/n8n-io/nod, Apache-2.0); see NOTICE. Pure helpers live here so they can be unit-tested.
export const ISSUER = "https://auth.openai.com";
export const RESOURCE = "https://api.openai.com/v1";
export const PLAN_SCOPE = "chatgpt.tokens.use.direct";
export const PLACEHOLDER_CLIENT = "dynamic_agent_client"; // OpenAI issues the real client id back on the callback

export const random = () => randomBytes(32).toString("base64url");

export function authorizeUrl(p: { redirect: string; state: string; nonce: string; verifier: string; hostId: string }) {
  const u = new URL(`${ISSUER}/api/accounts/authorize`);
  u.search = new URLSearchParams({
    client_id: PLACEHOLDER_CLIENT, agent_name_hint: "Joyou", ext_agent_host_id: `urn:uuid:${p.hostId}`,
    response_type: "code", redirect_uri: p.redirect,
    scope: `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`, resource: RESOURCE,
    state: p.state, nonce: p.nonce,
    code_challenge: createHash("sha256").update(p.verifier).digest("base64url"), code_challenge_method: "S256",
  }).toString();
  return u.toString();
}

/** Checks the redirect back to our local listener. Anything odd is refused: wrong state, extra or missing parameters, wrong place. */
export function parseCallback(cb: URL, redirect: URL, state: string): { code: string; clientId: string } | { error: string } {
  if (cb.origin !== redirect.origin || cb.pathname !== redirect.pathname || cb.username || cb.password || cb.hash) return { error: "wrong address" };
  if (cb.searchParams.getAll("state").length !== 1 || cb.searchParams.get("state") !== state) return { error: "wrong state" };
  if (cb.searchParams.has("error")) return { error: "declined" };
  const codes = cb.searchParams.getAll("code"), ids = cb.searchParams.getAll("client_id");
  if (codes.length !== 1 || !codes[0] || ids.length !== 1 || !ids[0] || ids[0] === PLACEHOLDER_CLIENT) return { error: "incomplete" };
  return { code: codes[0], clientId: ids[0] };
}

// ---- Talking to the model with a ChatGPT sign-in token. It is only accepted on OpenAI's Responses API (/v1/responses),
// not on Chat Completions, which answers 401 "no_matching_rule". ----
import type { Msg } from "./agent";

type Item = { type?: string; role?: string; content?: unknown; call_id?: string; name?: string; arguments?: string };

/** Joyou's chat history in the Responses API's input format. A model turn that has `raw` is replayed exactly as OpenAI returned it. */
export function toResponsesInput(history: Msg[]): unknown[] {
  return history.flatMap((m): unknown[] =>
    m.role === "user" ? [{ role: "user", content: m.text }]
    : m.role === "tool" ? m.results.map(r => ({ type: "function_call_output", call_id: r.id, output: r.output }))
    : Array.isArray(m.raw) ? m.raw
    : [{ role: "assistant", content: m.text ?? "" }]);
}

const parseArgs = (s?: string): Record<string, unknown> => { try { return JSON.parse(s || "{}"); } catch { return {}; } };

export function fromResponsesOutput(output: Item[]): Extract<Msg, { role: "model" }> {
  const calls = output.filter(i => i.type === "function_call").map(i => ({ id: i.call_id ?? "", name: i.name ?? "", args: parseArgs(i.arguments) }));
  const text = output.filter(i => i.type === "message").flatMap(i => (Array.isArray(i.content) ? i.content : []) as { type?: string; text?: string }[])
    .filter(c => c.type === "output_text").map(c => c.text ?? "").join("");
  return { role: "model", text: calls.length ? undefined : text, calls, raw: output };
}

/** Pick a model from the ones the account can use: newest "sol" first, else the first listed. */
export function pickModel(ids: string[]): string | undefined {
  const rank = (id: string) => (/sol/i.test(id) ? 0 : 1) * 1000 - (Number(/(\d+(?:\.\d+)?)/.exec(id)?.[1]) || 0);
  return [...ids].sort((a, b) => rank(a) - rank(b))[0];
}

/** Reads a Responses API event stream (text/event-stream). Finished items arrive as response.output_item.done, in order;
 *  the final response.completed can have an empty output, so items are collected as they finish. Throws on a failed run. */
export function parseResponsesStream(text: string): Item[] {
  const items: Item[] = [];
  let finished = false;
  for (const block of text.split(/\r?\n\r?\n/)) {
    const data = block.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trim()).join("");
    if (!data || data === "[DONE]") continue;
    let e: { type?: string; item?: Item; response?: { error?: { message?: string }; incomplete_details?: { reason?: string } }; message?: string };
    try { e = JSON.parse(data); } catch { continue; }
    if (e.type === "response.output_item.done" && e.item) items.push(e.item);
    else if (e.type === "response.completed" || e.type === "response.incomplete") finished = true;
    else if (e.type === "response.failed") throw new Error(e.response?.error?.message || "The model run failed.");
    else if (e.type === "error") throw new Error(e.message || "The model service returned an error.");
  }
  if (!finished && !items.length) throw new Error("The model stream ended without an answer.");
  return items;
}

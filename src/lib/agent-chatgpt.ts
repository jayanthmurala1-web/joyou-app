import type { Model } from "./agent";
import { RESOURCE, fromResponsesOutput, parseResponsesStream, pickModel, toResponsesInput } from "./chatgpt-core";

// ChatGPT sign-in adapter: the Responses API with function calling, using the sign-in access token as the bearer.
let picked: { at: number; id: string } | undefined; // shortcut: one cached pick for the whole process; fine for one local user

async function defaultModel(token: string) {
  if (picked && Date.now() - picked.at < 10 * 60_000) return picked.id;
  const res = await fetch(`${RESOURCE}/models`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw Object.assign(new Error(`ChatGPT model list ${res.status}`), { status: res.status });
  const body = await res.json() as { models?: { slug?: string; id?: string; visibility?: string }[]; data?: { id?: string }[] };
  const ids = (body.models ?? body.data ?? []).filter(m => !("visibility" in m) || !m.visibility || m.visibility === "list").map(m => ("slug" in m ? m.slug : undefined) || m.id || "").filter((s): s is string => !!s);
  const id = pickModel(ids);
  if (!id) throw new Error("Your ChatGPT plan lists no usable models.");
  console.log("ChatGPT models available:", ids.join(", "), "| using", id); // model names only, no secrets
  return (picked = { at: Date.now(), id }).id;
}

// Request shape follows n8n's Nod (Apache-2.0, see NOTICE): always streamed, store:false, the system prompt as a developer message.
export const chatgpt = (model: string | undefined, token: string): Model => async ({ system, history, tools }) => {
  const body = JSON.stringify({
    model: model || await defaultModel(token), stream: true, store: false, include: ["reasoning.encrypted_content"],
    input: [{ role: "developer", content: system }, ...toResponsesInput(history)],
    // strict:false because Responses defaults to strict schemas, which our tool schemas don't satisfy
    ...(tools.length && { tools: tools.map(t => ({ type: "function", name: t.name, description: t.description, parameters: t.inputSchema, strict: false })) }),
  });
  const send = () => fetch(`${RESOURCE}/responses`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "text/event-stream" }, body, signal: AbortSignal.timeout(120_000) });
  let res = await send().catch(() => undefined);
  if (!res || res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 2000)); res = await send(); } // retry once, like postJson
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`api.openai.com ${res.status}: ${text.slice(0, 300)}`), { status: res.status });
  return fromResponsesOutput(parseResponsesStream(text));
};

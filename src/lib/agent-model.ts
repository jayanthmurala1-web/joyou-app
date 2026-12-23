import type { Model } from "./agent";
import { gemini } from "./agent-gemini";
import { openai } from "./agent-openai";
import { claude } from "./agent-claude";
import { chatgpt } from "./agent-chatgpt";
import { activeAiKey, reachableBaseUrl, type AiProvider } from "./ai-keys";
import type { ObjectId } from "mongodb";

// shortcut: one provider per server via AGENT_PROVIDER, no automatic fallback; add fallback when one provider's outages hurt users.
const providers = {
  gemini: { key: "GEMINI_API_KEY", make: gemini },
  openai: { key: "OPENAI_API_KEY", make: openai },
  claude: { key: "ANTHROPIC_API_KEY", make: claude },
} as const;

/** A model for one saved connection. OpenAI and local servers use Chat Completions; ChatGPT sign-in uses the Responses API with the access token. */
export const makeModel = (provider: AiProvider, key: string, model?: string, baseUrl?: string): Model =>
  provider === "gemini" ? gemini(model, key) : provider === "claude" ? claude(model, key) : provider === "chatgpt" ? chatgpt(model, key) : openai(model, key, reachableBaseUrl(baseUrl));

/** The user's own saved key if they have one, else the server's configured provider; undefined when neither exists. */
export async function agentModel(userId?: ObjectId): Promise<Model | undefined> {
  const mine = userId && await activeAiKey(userId);
  if (mine) return makeModel(mine.provider, mine.key, mine.model, mine.baseUrl);
  const p = providers[(process.env.AGENT_PROVIDER || "gemini") as keyof typeof providers];
  return p && process.env[p.key] ? p.make() : undefined;
}

/** POST JSON; retries once after 2s on 429/5xx/network error. A non-2xx becomes an Error carrying `status` (the route turns 429 into a quota message). */
export async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const send = () => fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  let res = await send().catch(() => undefined);
  if (!res || res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 2000)); res = await send(); }
  if (!res.ok) throw Object.assign(new Error(`${new URL(url).host} ${res.status}: ${(await res.text()).slice(0, 300)}`), { status: res.status });
  return res.json();
}

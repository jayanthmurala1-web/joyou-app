// Pure helpers (no imports) so plain Node can unit-test them.
// compatible = any OpenAI-style server (Ollama, LM Studio, ...). chatgpt = "Sign in with ChatGPT". Both are local-mode only.
export const AI_PROVIDERS = ["gemini", "openai", "claude", "compatible", "chatgpt"] as const;
export const LOCAL_ONLY: readonly AiProvider[] = ["compatible", "chatgpt"];
export type AiProvider = (typeof AI_PROVIDERS)[number];
export const isAiProvider = (p: unknown): p is AiProvider => AI_PROVIDERS.includes(p as AiProvider);

const NAMES: Record<AiProvider, string> = { gemini: "Google Gemini", openai: "OpenAI", claude: "Anthropic", compatible: "your local server", chatgpt: "ChatGPT" };

/** Catches a key pasted into the wrong provider's field. A passing key is not proof it works (that needs a live call). */
export function keyShapeProblem(provider: AiProvider, raw: string): string | undefined {
  const k = raw.trim();
  if (k.length < 20 || k.length > 300 || /\s/.test(k)) return "That doesn't look like an API key.";
  const looksLike: AiProvider | undefined = k.startsWith("sk-ant-") ? "claude" : k.startsWith("AIza") ? "gemini" : k.startsWith("sk-") ? "openai" : undefined;
  if (looksLike && looksLike !== provider) return `That looks like an ${NAMES[looksLike]} key, not ${NAMES[provider]}.`;
}

export const last4 = (k: string) => k.trim().slice(-4);


/** In Docker, "localhost" is the container itself: point it at the user's computer (JOYOU_HOST_ALIAS, set in docker-compose.yml). */
export const reachableBaseUrl = (url?: string, alias = process.env.JOYOU_HOST_ALIAS) =>
  alias ? url?.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1|\[::1\])(?=[:/]|$)/i, `$1${alias}`) : url;

/** A server address for a local model: http(s) only, no login in the URL, no query. Returns it cleaned, or undefined. */
export function normalizeBaseUrl(raw: string): string | undefined {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return undefined; }
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password || u.search || u.hash) return undefined;
  return u.href.replace(/\/+$/, "");
}

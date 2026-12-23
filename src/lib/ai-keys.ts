import type { ObjectId } from "mongodb";
import { decrypt, encrypt } from "./oauth-core";

// db is imported lazily so the pure helpers below can be unit-tested without a database or env.
const db = async () => (await import("./db")).db();

// The user's own AI key. One per provider, stored encrypted; users.aiProvider says which one Joyou uses.
// The key is never returned to the browser: the list shows only the last 4 characters.
export { AI_PROVIDERS, LOCAL_ONLY, isAiProvider, keyShapeProblem, last4, normalizeBaseUrl, reachableBaseUrl, type AiProvider } from "./ai-keys-core";
import { isAiProvider, last4, type AiProvider } from "./ai-keys-core";

export async function saveAiKey(userId: ObjectId, provider: AiProvider, key: string, model?: string, baseUrl?: string) {
  const d = await db();
  await d.collection("ai_keys").updateOne({ userId, provider },
    { $set: { ...(key.trim() && { keyEnc: encrypt(key.trim()) }), last4: last4(key), model: model || null, baseUrl: baseUrl || null, savedAt: new Date() },
      ...(!key.trim() && { $unset: { keyEnc: "" } }) }, { upsert: true });
  await d.collection("users").updateOne({ _id: userId }, { $set: { aiProvider: provider } }); // the newest connection becomes the one in use
}

/** Stores the ChatGPT sign-in tokens (one encrypted blob) and makes ChatGPT the one in use. */
export async function saveChatGptCredential(userId: ObjectId, c: import("./chatgpt-auth").ChatGptCredential) {
  const d = await db();
  await d.collection("ai_keys").updateOne({ userId, provider: "chatgpt" },
    { $set: { keyEnc: encrypt(JSON.stringify(c)), last4: "", account: c.email ?? null, savedAt: new Date() }, $setOnInsert: { model: null, baseUrl: null } }, { upsert: true });
  await d.collection("users").updateOne({ _id: userId }, { $set: { aiProvider: "chatgpt" } });
}

export async function removeAiKey(userId: ObjectId, provider: AiProvider) {
  const d = await db();
  await d.collection("ai_keys").deleteOne({ userId, provider });
  const next = await d.collection("ai_keys").findOne({ userId }, { sort: { savedAt: -1 }, projection: { provider: 1 } }); // fall back to another saved one
  await d.collection("users").updateOne({ _id: userId, aiProvider: provider }, next ? { $set: { aiProvider: next.provider } } : { $unset: { aiProvider: "" } });
}

/** For the Settings screen: what is saved, never the key itself. */
export async function listAiKeys(userId: ObjectId) {
  const d = await db();
  const [rows, user] = await Promise.all([
    d.collection("ai_keys").find({ userId }, { projection: { _id: 0, provider: 1, last4: 1, model: 1, baseUrl: 1, account: 1 } }).toArray(),
    d.collection("users").findOne({ _id: userId }, { projection: { aiProvider: 1 } }),
  ]);
  return { active: user?.aiProvider as AiProvider | undefined, keys: rows as unknown as { provider: AiProvider; last4: string; model: string | null; baseUrl: string | null; account: string | null }[] };
}

/** Agent access: the paid-plan flag, or (downloaded app only) any saved AI connection, since the user then pays for their own AI. */
export async function canUseAgent(userId: ObjectId, agentAccess: unknown) {
  if (agentAccess) return true;
  if (!(await import("./local")).isLocalMode()) return false;
  return !!(await listAiKeys(userId)).active;
}

/** Reading PDFs always uses Gemini: the user's saved Gemini key (even when another AI is in use), else the server's. */
export async function geminiKey(userId: ObjectId) {
  const row = await (await db()).collection("ai_keys").findOne({ userId, provider: "gemini" });
  return row?.keyEnc ? decrypt(String(row.keyEnc)) : process.env.GEMINI_API_KEY || undefined;
}

/** The key Joyou should use for this user, decrypted, or undefined when they saved none. */
export async function activeAiKey(userId: ObjectId) {
  const d = await db();
  const provider = (await d.collection("users").findOne({ _id: userId }, { projection: { aiProvider: 1 } }))?.aiProvider;
  if (!isAiProvider(provider)) return undefined;
  const row = await d.collection("ai_keys").findOne({ userId, provider });
  if (!row) return undefined;
  const model = (row.model as string | null) ?? undefined, baseUrl = (row.baseUrl as string | null) ?? undefined;
  const secret = row.keyEnc ? decrypt(String(row.keyEnc)) : ""; // a local server may need no key
  if (provider !== "chatgpt") return { provider, key: secret, model, baseUrl };
  // ChatGPT sign-in: refresh the access token a minute before it expires, and save the rotated refresh token.
  // shortcut: two requests refreshing at once can burn the rotating refresh token; the user would just sign in again.
  let cred = JSON.parse(secret) as import("./chatgpt-auth").ChatGptCredential;
  if (cred.expires - 60_000 < Date.now()) {
    cred = await (await import("./chatgpt-auth")).refreshChatGpt(cred);
    await saveChatGptCredential(userId, cred);
  }
  return { provider, key: cred.access, model, baseUrl };
}

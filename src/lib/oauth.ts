import { ObjectId } from "mongodb";
import { z } from "zod";
import { db } from "./db";
import { CODE_TTL_MS, GRANT_MAX_MS, issueTokens, pkceOk, randomToken, redirectUriAllowed, rotateRefresh, sha256, type TokenStore } from "./oauth-core";

export const APP_URL = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const MCP_URL = `${APP_URL}/api/mcp`;

// Browser-based MCP clients call these endpoints cross-origin.
export const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store" } });
export const oauthError = (error: string, description: string, status = 400) => json({ error, error_description: description }, status);

export const ClientRegistration = z.object({
  redirect_uris: z.array(z.string().max(500).refine(redirectUriAllowed, "redirect_uri must be https or loopback http")).min(1).max(5),
  client_name: z.string().max(100).optional(),
});

export async function getClient(clientId: string) {
  return (await db()).collection("oauth_clients").findOne({ _id: clientId as never });
}

// Validates an authorize request. Errors here are shown on our page, never redirected (the redirect itself may be bad).
export async function checkAuthorizeRequest(p: Record<string, string | undefined>) {
  const client = p.client_id ? await getClient(p.client_id) : null;
  if (!client) return { error: "Unknown app. Remove the Joyou connector and add it again." } as const;
  if (!p.redirect_uri || !(client.redirect_uris as string[]).includes(p.redirect_uri)) return { error: "This app sent a redirect address it didn't register." } as const;
  if (p.response_type !== "code") return { error: "Unsupported response_type." } as const;
  if (!p.code_challenge || p.code_challenge_method !== "S256") return { error: "PKCE (S256) is required." } as const;
  return { client, redirectUri: p.redirect_uri, codeChallenge: p.code_challenge, state: p.state } as const;
}

const CLIENT_KEEP_MS = GRANT_MAX_MS + 10 * 24 * 3600_000;

export async function issueCode(userId: ObjectId, clientId: string, redirectUri: string, codeChallenge: string) {
  const code = randomToken();
  const d = await db();
  // Keep a used app registration alive past its longest possible grant; unused ones expire (TTL index, see db.ts).
  await d.collection("oauth_clients").updateOne({ _id: clientId as never }, { $set: { expiresAt: new Date(Date.now() + CLIENT_KEEP_MS) } });
  await d.collection("oauth_codes").insertOne({
    _id: sha256(code) as never, userId, clientId, redirectUri, codeChallenge, expiresAt: new Date(Date.now() + CODE_TTL_MS),
  });
  return code;
}

const tokenStore = async () => (await db()).collection("oauth_tokens") as unknown as TokenStore;

export async function exchangeCode(f: { code?: string; client_id?: string; redirect_uri?: string; code_verifier?: string }) {
  if (!f.code || !f.client_id || !f.code_verifier) return null;
  // Delete on read: a code works exactly once.
  const row = await (await db()).collection("oauth_codes").findOneAndDelete({ _id: sha256(f.code) as never });
  if (!row || row.expiresAt < new Date() || row.clientId !== f.client_id) return null;
  if (f.redirect_uri !== undefined && f.redirect_uri !== row.redirectUri) return null;
  if (!pkceOk(f.code_verifier, row.codeChallenge)) return null;
  return issueTokens(await tokenStore(), row.userId, row.clientId);
}

export async function refreshTokens(f: { refresh_token?: string; client_id?: string }) {
  return rotateRefresh(await tokenStore(), f);
}

export async function userFromBearer(req: Request): Promise<ObjectId | null> {
  const m = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i);
  if (!m) return null;
  const d = await db();
  const row = await d.collection("oauth_tokens").findOne({ _id: sha256(m[1]) as never, type: "access" });
  if (!row || row.expiresAt <= new Date()) return null;
  // Record the AI's latest visit (for "your daily AI run stopped" warnings). At most one write per 10 minutes.
  const now = new Date();
  await d.collection("users").updateOne(
    { _id: row.userId, $or: [{ lastAiVisitAt: { $exists: false } }, { lastAiVisitAt: { $lt: new Date(now.getTime() - 600_000) } }] },
    { $set: { lastAiVisitAt: now } },
  );
  return row.userId as ObjectId;
}

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

// Pure security helpers for Joyou's OAuth server. No database here, so all of it is unit-tested.

export const randomToken = () => randomBytes(32).toString("base64url");
// Only hashes are stored, so a database leak never exposes a working code or token.
export const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");

export const CODE_TTL_MS = 10 * 60 * 1000;
export const ACCESS_TTL_S = 60 * 60;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// PKCE S256: the client proves it started the flow, so a stolen code is useless.
export function pkceOk(verifier: string, challenge: string) {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const a = Buffer.from(sha256(verifier)), b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Redirects must be https, or plain http only to this machine (desktop/CLI clients like Claude Code).
export function redirectUriAllowed(uri: string) {
  let u: URL;
  try { u = new URL(uri); } catch { return false; }
  if (u.hash) return false;
  if (u.protocol === "https:") return true;
  return u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
}

// AES-256-GCM for secrets we must read back later (the user's GitHub token).
function key() {
  const k = Buffer.from(process.env.TOKEN_ENC_KEY ?? "", "base64url");
  if (k.length !== 32) throw new Error("TOKEN_ENC_KEY must be 32 bytes, base64url");
  return k;
}
export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map(b => b.toString("base64url")).join(".");
}
export function decrypt(sealed: string) {
  const [iv, tag, body] = sealed.split(".").map(s => Buffer.from(s, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString("utf8");
}

// Token issuing and refresh rotation. They take the token collection as an argument (no DB import here),
// so the theft-detection logic below is unit-tested with an in-memory fake.
type TokenRow = { _id: string; type: "access" | "refresh"; userId: unknown; clientId: string; expiresAt: Date; createdAt: Date; grantedAt: Date; used?: boolean };
export type TokenStore = {
  insertMany(rows: TokenRow[]): Promise<unknown>;
  findOneAndUpdate(filter: { _id: string; type: "refresh" }, update: { $set: { used: true } }): Promise<TokenRow | null>;
  deleteMany(filter: { userId: unknown; clientId: string }): Promise<unknown>;
};

// One approval lasts at most 90 days, however often it is refreshed; then the user approves again.
export const GRANT_MAX_MS = 90 * 24 * 3600_000;

export async function issueTokens(tokens: TokenStore, userId: unknown, clientId: string, grantedAt = new Date()) {
  const access = randomToken(), refresh = randomToken(), now = Date.now();
  const refreshEnd = Math.min(now + REFRESH_TTL_MS, grantedAt.getTime() + GRANT_MAX_MS);
  await tokens.insertMany([
    { _id: sha256(access), type: "access", userId, clientId, expiresAt: new Date(now + ACCESS_TTL_S * 1000), createdAt: new Date(now), grantedAt },
    { _id: sha256(refresh), type: "refresh", userId, clientId, expiresAt: new Date(refreshEnd), createdAt: new Date(now), grantedAt },
  ]);
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_S, refresh_token: refresh, scope: "joyou" };
}

// Rotation: each refresh token is single-use. Used ones are kept (marked) until they expire, so reuse is detectable:
// a reused refresh token means it was stolen, so the whole grant for that user+app is revoked.
export async function rotateRefresh(tokens: TokenStore, f: { refresh_token?: string; client_id?: string }) {
  if (!f.refresh_token) return null;
  const row = await tokens.findOneAndUpdate({ _id: sha256(f.refresh_token), type: "refresh" }, { $set: { used: true } });
  if (!row) return null;
  if (row.used) { await tokens.deleteMany({ userId: row.userId, clientId: row.clientId }); return null; }
  if (row.expiresAt < new Date() || (f.client_id && row.clientId !== f.client_id)) return null;
  const grantedAt = row.grantedAt ?? row.createdAt ?? new Date();
  if (grantedAt.getTime() + GRANT_MAX_MS < Date.now()) return null;
  return issueTokens(tokens, row.userId, row.clientId, grantedAt);
}

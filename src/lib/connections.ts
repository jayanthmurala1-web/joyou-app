import type { ObjectId } from "mongodb";
import { db } from "./db";
import { decrypt, encrypt } from "./oauth-core";

// Connectors are separate from login: a user can log in with Google and connect any GitHub account for data.
// Tokens are stored encrypted, one connection per provider per user.
// "github" uses OAuth (token stored encrypted); public-profile platforms store only the username.
export type Provider = string;

export async function getConnection(userId: ObjectId, provider: Provider) {
  const c = await (await db()).collection("connections").findOne({ userId, provider });
  return c ? { login: String(c.login), token: c.tokenEnc ? decrypt(c.tokenEnc) : "" } : null;
}

export async function saveConnection(userId: ObjectId, provider: Provider, login: string, token?: string) {
  const set = { login, connectedAt: new Date(), ...(token && { tokenEnc: encrypt(token) }) };
  await (await db()).collection("connections").updateOne(
    { userId, provider }, token ? { $set: set } : { $set: set, $unset: { tokenEnc: "" } }, { upsert: true });
}

// Best effort: tell GitHub to forget the grant. A failed revoke must never block deleting our copy.
export async function revokeGithub(token: string) {
  const { AUTH_GITHUB_ID: id, AUTH_GITHUB_SECRET: secret } = process.env;
  await fetch(`https://api.github.com/applications/${id}/grant`, {
    method: "DELETE",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, Accept: "application/vnd.github+json" },
    body: JSON.stringify({ access_token: token }), signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
}

export async function removeConnection(userId: ObjectId, provider: Provider) {
  const c = await getConnection(userId, provider);
  if (c && provider === "github") await revokeGithub(c.token);
  await (await db()).collection("connections").deleteOne({ userId, provider });
}

export const githubLoginOf = async (userId: ObjectId) =>
  (await (await db()).collection("connections").findOne({ userId, provider: "github" }, { projection: { login: 1 } }))?.login as string | undefined;

export const listConnections = async (userId: ObjectId) =>
  (await (await db()).collection("connections").find({ userId }, { projection: { _id: 0, provider: 1, login: 1 } }).toArray()) as unknown as { provider: string; login: string }[];

import type { ObjectId } from "mongodb";
import { db } from "./db";
import { READ_ONLY, type Category, type Perms } from "./tool-filter";

// Per-user, per-app AI permissions. Key: "composio:<toolkit>" or "mcp:<serverId>". Missing = read only.
export async function permsFor(userId: ObjectId, key: string): Promise<Perms> {
  const u = await (await db()).collection("users").findOne({ _id: userId }, { projection: { [`permissions.${key}`]: 1 } });
  return { ...READ_ONLY, ...(u?.permissions?.[key] ?? {}) };
}

export async function allPerms(userId: ObjectId): Promise<Record<string, Perms>> {
  return ((await (await db()).collection("users").findOne({ _id: userId }, { projection: { permissions: 1 } }))?.permissions ?? {}) as Record<string, Perms>;
}

export async function setPerms(userId: ObjectId, key: string, p: Perms) {
  await (await db()).collection("users").updateOne({ _id: userId }, { $set: { [`permissions.${key}`]: p } });
}

/** Log every non-read action the AI takes through Joyou, so the user can see exactly what happened. */
export async function logAction(userId: ObjectId, app: string, tool: string, category: Category, ok: boolean) {
  if (category === "read") return;
  await (await db()).collection("activity").insertOne({ userId, at: new Date(), app, tool, category, ok });
}

export const recentActions = async (userId: ObjectId, limit = 30) =>
  (await (await db()).collection("activity").find({ userId }, { projection: { _id: 0, userId: 0 } }).sort({ at: -1 }).limit(limit).toArray())
    .map(a => ({ at: (a.at as Date).toISOString(), app: a.app as string, tool: a.tool as string, category: a.category as Category, ok: !!a.ok }));

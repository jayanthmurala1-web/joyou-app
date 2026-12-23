import type { ObjectId } from "mongodb";
import { saveConnection } from "./connections";
import type { Platform } from "./platforms";
import { upsertProof } from "./proof";

// Shared by the username flow and the OAuth flow: check the profile live, save the connection, store a citable fact.
export async function linkPlatform(userId: ObjectId, p: Platform, username: string) {
  const activity = await p.fetch(username);
  if (!activity) return null;
  await saveConnection(userId, p.id, username);
  await upsertProof(userId, p.kind, p.id, `${p.id}:${username}`, activity.summary);
  return activity;
}

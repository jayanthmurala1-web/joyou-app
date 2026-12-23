import type { ObjectId } from "mongodb";
import { db } from "./db";
import { removeConnection } from "./connections";
import { composioReady, disconnectAll } from "./composio";
import { browserReady, stopBrowser } from "./browser";

// Remove everything Joyou holds for one user. Outside revokes are best effort: they must never block the purge.
export async function deleteUserData(userId: ObjectId) {
  await removeConnection(userId, "github").catch(() => {});
  if (composioReady()) await disconnectAll(userId).catch(() => {});
  if (browserReady()) await stopBrowser(userId).catch(() => {});
  const d = await db();
  // Tokens first, so connected AIs lose access immediately.
  for (const c of ["oauth_tokens", "oauth_codes", "connections", "ai_keys", "mcp_servers", "browser_sessions", "contacts", "applications", "activity", "resumes", "facts"]) await d.collection(c).deleteMany({ userId });
  await d.collection("users").deleteOne({ _id: userId });
}

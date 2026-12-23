import { randomUUID } from "node:crypto";
import { startChatGptSignIn } from "@/lib/chatgpt-auth";
import { db } from "@/lib/db";
import { isLocalMode } from "@/lib/local";
import { rateLimit } from "@/lib/rate-limit";
import { currentUserId, unauthorized } from "@/lib/session";

// Starts "Sign in with ChatGPT". Local mode only: OpenAI sends the browser back to a port on this computer.
export async function POST() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  if (!isLocalMode()) return Response.json({ error: "ChatGPT sign-in only works in the downloaded Joyou app, not on the website." }, { status: 403 });
  if (!(await rateLimit(`chatgpt-signin:${userId}`, 10, 3600_000))) return Response.json({ error: "Too many tries. Wait a while and try again." }, { status: 429 });
  const users = (await db()).collection("users");
  const hostId = (await users.findOne({ _id: userId }, { projection: { agentHostId: 1 } }))?.agentHostId as string | undefined ?? randomUUID();
  await users.updateOne({ _id: userId }, { $set: { agentHostId: hostId } });
  try {
    return Response.json({ url: await startChatGptSignIn(userId, hostId) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("chatgpt sign-in start failed", (e as Error).message);
    return Response.json({ error: "Couldn't start the sign-in. Try again." }, { status: 500 });
  }
}

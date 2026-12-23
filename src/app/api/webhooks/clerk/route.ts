import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { deleteUserData } from "@/lib/delete-user";

// Clerk calls this when a login is deleted outside Joyou (dashboard, Clerk itself). Signed with CLERK_WEBHOOK_SIGNING_SECRET.
export async function POST(req: NextRequest) {
  if (!process.env.CLERK_WEBHOOK_SIGNING_SECRET) {
    console.error("CLERK_WEBHOOK_SIGNING_SECRET is not set: Clerk deletions are not being processed");
    return new Response("Webhook not configured", { status: 503 }); // Clerk retries, so nothing is lost once it's set
  }
  let evt;
  try { evt = await verifyWebhook(req); } catch { return new Response("Bad signature", { status: 400 }); }
  if (evt.type === "user.deleted" && evt.data.id) {
    const u = await (await db()).collection("users").findOne({ clerkId: evt.data.id }, { projection: { _id: 1 } });
    if (u) await deleteUserData(u._id);
  }
  return new Response(null, { status: 204 });
}

import { auth, currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { ObjectId } from "mongodb";
import { db } from "./db";
import { isLocalMode } from "./local";

// Clerk owns login (email+password, Google, GitHub). Our users collection keys off the Clerk user id.
// The only source of userId for every query. Never trust a userId from the request body.
export async function currentUserId(): Promise<ObjectId | null> {
  if (isLocalMode()) { // no login on your own computer: one built-in user
    await connection(); // without Clerk nothing else marks the page as per-request, so `next build` would freeze it into static HTML
    // Optional JOYOU_LOCAL_USER=<user _id>: act as an existing account instead (for example one you used on the hosted app).
    const as = process.env.JOYOU_LOCAL_USER;
    if (as && ObjectId.isValid(as)) {
      const found = await (await db()).collection("users").findOne({ _id: new ObjectId(as) }, { projection: { _id: 1 } });
      if (found) return found._id;
    }
    const row = await (await db()).collection("users").findOneAndUpdate({ clerkId: "local" }, { $setOnInsert: { clerkId: "local", createdAt: new Date(), name: "You", email: null } }, { upsert: true, returnDocument: "after" });
    return row!._id;
  }
  const { userId: clerkId } = await auth();
  if (!clerkId) return null;
  const users = (await db()).collection("users");
  const found = await users.findOne({ clerkId }, { projection: { _id: 1 } });
  if (found) return found._id;
  const cu = await currentUser();
  const now = new Date();
  const row = await users.findOneAndUpdate(
    { clerkId },
    { $setOnInsert: { clerkId, createdAt: now, name: cu?.fullName || cu?.username || "You", email: cu?.primaryEmailAddress?.emailAddress ?? null } },
    { upsert: true, returnDocument: "after" },
  );
  return row!._id;
}

export const unauthorized = () => Response.json({ error: "Sign in first" }, { status: 401 });

import { db } from "@/lib/db";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { currentUserId, unauthorized } from "@/lib/session";
import { deleteUserData } from "@/lib/delete-user";
import { isLocalMode } from "@/lib/local";

// Delete my account: revoke GitHub access, then remove every record we hold. The client signs out after.
export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  // Login first: if this fails nothing is lost and the user can retry. Data second; if that fails,
  // the Clerk user.deleted webhook purges it again, so no half-deleted account is left with a working login.
  const clerkId = isLocalMode() ? null : (await auth()).userId; // no Clerk login to delete locally
  if (clerkId) await (await clerkClient()).users.deleteUser(clerkId);
  await deleteUserData(userId);
  return new Response(null, { status: 204 });
}

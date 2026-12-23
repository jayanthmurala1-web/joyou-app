import { removeConnection } from "@/lib/connections";
import { currentUserId, unauthorized } from "@/lib/session";

export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  await removeConnection(userId, "github");
  return new Response(null, { status: 204 });
}

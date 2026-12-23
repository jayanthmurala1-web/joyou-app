import { trackerFor } from "@/lib/applications";
import { currentUserId, unauthorized } from "@/lib/session";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  return Response.json(await trackerFor(userId));
}

import { composioReady, connectedApps } from "@/lib/composio";
import { currentUserId, unauthorized } from "@/lib/session";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  if (!composioReady()) return Response.json({ ready: false, connected: [] });
  return Response.json({ ready: true, connected: (await connectedApps(userId)).map(a => a.toolkit) });
}

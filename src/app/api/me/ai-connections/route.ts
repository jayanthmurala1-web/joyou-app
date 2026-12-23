import { db } from "@/lib/db";
import { MCP_URL } from "@/lib/oauth";
import { currentUserId, unauthorized } from "@/lib/session";

// AI apps (Claude, ChatGPT...) currently holding a live Joyou token for this user.
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const d = await db();
  const rows = await d.collection("oauth_tokens").aggregate([
    { $match: { userId, type: "refresh", expiresAt: { $gt: new Date() } } },
    { $group: { _id: "$clientId", since: { $min: "$createdAt" } } },
    { $lookup: { from: "oauth_clients", localField: "_id", foreignField: "_id", as: "client" } },
  ]).toArray();
  return Response.json({
    mcpUrl: MCP_URL,
    connections: rows.map(r => ({ clientId: r._id, name: r.client[0]?.client_name ?? "AI app", since: r.since })),
  });
}

// Revoke: delete every token this app holds for this user.
export async function DELETE(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const clientId = new URL(req.url).searchParams.get("client");
  if (!clientId) return Response.json({ error: "client is required" }, { status: 400 });
  await (await db()).collection("oauth_tokens").deleteMany({ userId, clientId });
  return new Response(null, { status: 204 });
}

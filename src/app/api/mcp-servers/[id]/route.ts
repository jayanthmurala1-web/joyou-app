import { reconnectServer, removeServer } from "@/lib/custom-mcp";
import { currentUserId, unauthorized } from "@/lib/session";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/mcp-servers/[id]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  return (await removeServer(userId, (await ctx.params).id)) ? new Response(null, { status: 204 }) : Response.json({ error: "Not found" }, { status: 404 });
}

// Retry sign-in for a connector stuck on "needs sign-in".
export async function POST(_req: Request, ctx: RouteContext<"/api/mcp-servers/[id]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  try {
    const r = await reconnectServer(userId, (await ctx.params).id);
    return r ? Response.json(r) : Response.json({ error: "Not found" }, { status: 404 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Couldn't connect." }, { status: 400 });
  }
}

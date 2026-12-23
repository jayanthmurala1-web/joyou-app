import { disconnectApp } from "@/lib/composio";
import { currentUserId, unauthorized } from "@/lib/session";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/connect/composio/[toolkit]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  await disconnectApp(userId, (await ctx.params).toolkit);
  return new Response(null, { status: 204 });
}

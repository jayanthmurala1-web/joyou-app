import { connectLink } from "@/lib/composio";
import { APP_URL } from "@/lib/oauth";
import { currentUserId } from "@/lib/session";

// Sends the user to Composio's hosted connect page for one app (e.g. Gmail), then back to /connect.
export async function GET(_req: Request, ctx: RouteContext<"/api/connect/composio/[toolkit]/start">) {
  const userId = await currentUserId();
  if (!userId) return Response.redirect(`${APP_URL}/sign-in?redirect_url=%2Fconnect`);
  try {
    return Response.redirect(await connectLink(userId, (await ctx.params).toolkit));
  } catch {
    return Response.redirect(`${APP_URL}/connect?error=composio_failed`);
  }
}

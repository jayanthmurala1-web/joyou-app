import { finishLogin } from "@/lib/custom-mcp";
import { APP_URL } from "@/lib/oauth";
import { currentUserId } from "@/lib/session";

// The custom server's login sends the browser back here. State is matched to this user's pending connector.
export async function GET(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.redirect(`${APP_URL}/sign-in?redirect_url=%2Fconnect`);
  const q = new URL(req.url).searchParams;
  const state = q.get("state"), code = q.get("code");
  const ok = state && code ? await finishLogin(userId, state, code).catch(() => false) : false;
  return Response.redirect(`${APP_URL}/connect?${ok ? "connected=custom" : "error=custom_failed"}`);
}

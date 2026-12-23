import { cookies } from "next/headers";
import { APP_URL } from "@/lib/oauth";
import { randomToken } from "@/lib/oauth-core";
import { currentUserId } from "@/lib/session";

// Connect a GitHub account for data (repos, READMEs). Separate from login; can be a different account.
export async function GET() {
  if (!(await currentUserId())) return Response.redirect(`${APP_URL}/sign-in?redirect_url=%2Fconnect`);
  const state = randomToken();
  // One-time state in an httpOnly cookie: blocks CSRF (someone linking their GitHub to your account).
  (await cookies()).set("gh_connect_state", state, { httpOnly: true, sameSite: "lax", secure: APP_URL.startsWith("https"), path: "/api/connect/github", maxAge: 600 });
  const url = new URL("https://github.com/login/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: process.env.AUTH_GITHUB_ID!, redirect_uri: `${APP_URL}/api/connect/github/callback`,
    scope: "read:user", state, prompt: "select_account",
  }).toString();
  return Response.redirect(url.toString());
}

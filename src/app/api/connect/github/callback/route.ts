import { cookies } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { saveConnection } from "@/lib/connections";
import { APP_URL } from "@/lib/oauth";
import { currentUserId } from "@/lib/session";

const back = (q: string) => Response.redirect(`${APP_URL}/connect?${q}`);

export async function GET(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.redirect(`${APP_URL}/sign-in?redirect_url=%2Fconnect`);
  const p = new URL(req.url).searchParams;
  const jar = await cookies();
  const expected = jar.get("gh_connect_state")?.value ?? "";
  jar.delete({ name: "gh_connect_state", path: "/api/connect/github" });
  const state = p.get("state") ?? "";
  if (!expected || expected.length !== state.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(state))) return back("error=github_state");
  if (!p.get("code")) return back("error=github_denied");

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    signal: AbortSignal.timeout(10_000), method: "POST", headers: { Accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ client_id: process.env.AUTH_GITHUB_ID, client_secret: process.env.AUTH_GITHUB_SECRET, code: p.get("code"), redirect_uri: `${APP_URL}/api/connect/github/callback` }),
  }).catch(() => null);
  const token = (await tokenRes?.json().catch(() => null))?.access_token as string | undefined;
  if (!token) return back("error=github_token");
  const me = await fetch("https://api.github.com/user", { signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } }).catch(() => null);
  const login = me?.ok ? (await me.json()).login as string : null;
  if (!login) return back("error=github_user");

  await saveConnection(userId, "github", login, token);
  return back("connected=github");
}

import { removeConnection } from "@/lib/connections";
import { linkPlatform } from "@/lib/link-platform";
import { cleanUsername, platformById } from "@/lib/platforms";
import { currentUserId, unauthorized } from "@/lib/session";

// Connect a public-profile platform (LeetCode, GitLab, Codeforces, ...): check the username live,
// save it as a connection, and store the current summary as a citable fact.
export async function POST(req: Request, ctx: RouteContext<"/api/connect/[platform]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const p = platformById((await ctx.params).platform);
  if (!p) return Response.json({ error: "Unknown connector." }, { status: 404 });
  const username = cleanUsername(String((await req.json().catch(() => null))?.username ?? ""));
  if (!p.user.test(username)) return Response.json({ error: `Enter your ${p.label}.` }, { status: 400 });
  const activity = await linkPlatform(userId, p, username);
  if (!activity) return Response.json({ error: `Couldn't find that ${p.name} profile, or it has nothing public yet.` }, { status: 404 });
  return Response.json({ username, summary: activity.summary });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/connect/[platform]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const p = platformById((await ctx.params).platform);
  if (!p) return Response.json({ error: "Unknown connector." }, { status: 404 });
  await removeConnection(userId, p.id);
  return new Response(null, { status: 204 });
}

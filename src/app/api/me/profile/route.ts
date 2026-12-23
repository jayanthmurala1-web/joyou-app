import { githubLoginOf, listConnections } from "@/lib/connections";
import { Cv } from "@/lib/cv";
import { saveCv } from "@/lib/cv-sync";
import { db } from "@/lib/db";
import { Profile } from "@/lib/profile";
import { currentUserId, unauthorized } from "@/lib/session";

const Body = Profile.extend({ cv: Cv });

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const u = await (await db()).collection("users").findOne({ _id: userId }, { projection: { profile: 1, name: 1, links: 1, cv: 1 } });
  return Response.json({ ...(u?.profile ?? {}), name: u?.profile?.name ?? u?.name, cv: Cv.parse(u?.cv ?? {}), links: u?.links ?? [], githubLogin: await githubLoginOf(userId), connections: await listConnections(userId) });
}

export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return Response.json({ error: `${i.path.filter(p => typeof p === "string").join(" ")}: ${i.message}`.replace(/^: /, "") }, { status: 400 });
  }
  const { cv, ...profile } = parsed.data;
  const now = new Date();
  const links = [cv.links.linkedin, cv.links.github, cv.links.portfolio].filter(Boolean);
  await (await db()).collection("users").updateOne(
    { _id: userId },
    { $set: { profile, name: profile.name, links, updatedAt: now, onboardedAt: now } },
  );
  await saveCv(userId, cv);
  return new Response(null, { status: 204 });
}

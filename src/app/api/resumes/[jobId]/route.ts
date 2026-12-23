import { jobIdParam } from "@/lib/resumes";
import { db } from "@/lib/db";
import { ResumeEdit } from "@/lib/resume";
import { currentUserId, unauthorized } from "@/lib/session";

export async function PUT(req: Request, ctx: { params: Promise<{ jobId: string }> }) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const jobId = jobIdParam((await ctx.params).jobId);
  const parsed = ResumeEdit.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });

  // A bullet may only keep a fact link to one of this user's own facts.
  const d = await db();
  const own = new Set((await d.collection("facts").find({ userId }, { projection: { _id: 1 } }).toArray()).map(f => f._id.toString()));
  const clean = <T extends { bullets: { text: string; factId?: string }[] }>(xs: T[]) =>
    xs.map(x => ({ ...x, bullets: x.bullets.filter(b => b.text).map(b => (b.factId && own.has(b.factId) ? b : { text: b.text })) }));
  const { experience, projects, ...rest } = parsed.data;

  // userId in the filter: a user can only ever change their own resume.
  const { matchedCount } = await d.collection("resumes").updateOne(
    { userId, jobId },
    { $set: { ...rest, experience: clean(experience), projects: clean(projects), editedByUser: true, updatedAt: new Date() } },
  );
  return matchedCount ? new Response(null, { status: 204 }) : Response.json({ error: "Resume not found" }, { status: 404 });
}

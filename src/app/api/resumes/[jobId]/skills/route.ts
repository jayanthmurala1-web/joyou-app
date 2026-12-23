import { SKILLS, atsCheck, mentions } from "@/lib/ats";
import { db } from "@/lib/db";
import type { Resume } from "@/lib/types";
import { addSkill } from "@/lib/resume";
import { jobIdParam } from "@/lib/resumes";
import { currentUserId, unauthorized } from "@/lib/session";

// The user confirms they have a keyword this job asks for: save it as a fact (so future ranking and resumes use it)
// and add it to this resume's Skills section right away.
export async function POST(req: Request, ctx: { params: Promise<{ jobId: string }> }) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const jobId = jobIdParam((await ctx.params).jobId);
  const asked = (await req.json().catch(() => null))?.skill;
  const skill = SKILLS.find(s => s === asked);
  if (!skill) return Response.json({ error: "Unknown skill." }, { status: 400 });

  const d = await db();
  // userId in the filter: only the user's own resume.
  const resume = await d.collection("resumes").findOne({ userId, jobId });
  const job = resume?.job as { description?: string } | undefined;
  if (!job || !resume) return Response.json({ error: "Resume not found." }, { status: 404 });
  if (!mentions(String(job.description ?? ""), skill)) return Response.json({ error: "This job doesn't ask for that skill." }, { status: 400 });

  const now = new Date();
  await d.collection("facts").updateOne(
    { userId, "source.type": "confirmed-skill", "source.ref": skill },
    { $set: { kind: "skill", text: skill, editedByUser: true, updatedAt: now }, $setOnInsert: { userId, source: { type: "confirmed-skill", ref: skill }, createdAt: now } },
    { upsert: true },
  );
  const skills = addSkill(resume.skills ?? [], skill);
  await d.collection("resumes").updateOne({ userId, jobId }, { $set: { skills, updatedAt: now } });
  return Response.json({ score: atsCheck({ ...(resume as unknown as Resume), skills }, String(job.description ?? "")).score });
}

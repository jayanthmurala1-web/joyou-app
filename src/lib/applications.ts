import type { ObjectId } from "mongodb";
import { z } from "zod";
import { db } from "./db";

// Application tracker. Every job on the user's shortlist (a saved resume) is tracked, starting as "Saved".
// Only the status and a short note are stored; Joyou never applies or emails for the user.
export const STATUSES = ["Saved", "Applied", "Interview", "Offer", "Rejected"] as const;
export type Status = (typeof STATUSES)[number];

export const AppUpdate = z.object({
  status: z.enum(STATUSES),
  note: z.string().trim().max(500).optional(),
}).strict();

export type TrackedJob = { jobId: string; title: string; company: string; status: Status; note: string; updatedAt: string | null };

export async function trackerFor(userId: ObjectId): Promise<TrackedJob[]> {
  const d = await db();
  const [resumes, apps] = await Promise.all([
    d.collection("resumes").find({ userId }, { projection: { jobId: 1, updatedAt: 1, "job.title": 1, "job.company": 1 } }).sort({ updatedAt: -1 }).toArray(),
    d.collection("applications").find({ userId }).toArray(),
  ]);
  const appById = new Map(apps.map(a => [String(a.jobId), a]));
  return resumes.filter(r => r.job).map(r => {
    const j = r.job as { title: string; company: string }, a = appById.get(r.jobId);
    return { jobId: r.jobId, title: j.title, company: j.company, status: (a?.status as Status) ?? "Saved", note: a?.note ?? "", updatedAt: a?.updatedAt?.toISOString() ?? null };
  });
}

/** Change a job's status (and note). Only jobs on this user's shortlist can be tracked. */
export async function setStatus(userId: ObjectId, jobId: string, u: z.infer<typeof AppUpdate>) {
  const d = await db();
  if (!(await d.collection("resumes").findOne({ userId, jobId }, { projection: { _id: 1 } }))) return false;
  const now = new Date();
  await d.collection("applications").updateOne(
    { userId, jobId },
    { $set: { status: u.status, updatedAt: now, ...(u.note !== undefined && { note: u.note }) }, $push: { history: { status: u.status, at: now } } as never },
    { upsert: true },
  );
  return true;
}

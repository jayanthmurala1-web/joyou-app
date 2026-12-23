import type { ObjectId, WithId, Document } from "mongodb";
import { db } from "./db";
import type { Job, Resume } from "./types";
import type { Custom } from "./templates";
import { getJob } from "./jobs";

// Plain object for client components: drops Mongo ObjectIds/Dates (not serializable), userId (never sent to the browser) and the job copy (sent separately).
const toResume = ({ _id, userId: _u, createdAt: _c, updatedAt: _up, job: _j, ...r }: WithId<Document>) => ({ ...r, id: _id.toString() }) as unknown as Resume & { matchReasons: string[] };

// Saved resumes for the shortlist, newest first, each with the copy of its job saved alongside it.
export async function shortlistFor(userId: ObjectId) {
  const resumes = await (await db()).collection("resumes").find({ userId }).sort({ updatedAt: -1 }).toArray();
  return resumes.flatMap(r => (r.job ? [{ resume: toResume(r), job: { ...r.job, id: r.jobId } as Job }] : []));
}

// Job ids contain ":" ("greenhouse:airbnb:123"); Next passes [id] route params still URL-encoded, so decode once here.
export const jobIdParam = (raw: string) => { try { return decodeURIComponent(raw); } catch { return raw; } };

export async function resumeForJob(userId: ObjectId, jobId: string) {
  const d = await db();
  const [r, u] = await Promise.all([
    d.collection("resumes").findOne({ userId, jobId }),
    d.collection("users").findOne({ _id: userId }, { projection: { templateId: 1, customTemplate: 1 } }),
  ]);
  // A saved resume carries its own copy of the job; only a job the user hasn't saved yet comes from the jobs service.
  const job = r?.job ? ({ ...r.job, id: jobId } as Job) : await getJob(jobId);
  // The user's current template wins, so switching templates updates resumes already saved.
  return { resume: r ? { ...toResume(r), templateId: u?.templateId ?? r.templateId, custom: u?.customTemplate } : null, job };
}

export type Person = { name: string; title: string; why: string; source: string; profile_url?: string; channel: "linkedin" | "email"; message: string };

export async function contactsFor(userId: ObjectId, jobId: string): Promise<Person[]> {
  return ((await (await db()).collection("contacts").findOne({ userId, jobId }))?.people ?? []) as Person[];
}

export async function contactCounts(userId: ObjectId) {
  const rows = await (await db()).collection("contacts").find({ userId }, { projection: { jobId: 1, people: 1 } }).toArray();
  return new Map(rows.map(r => [String(r.jobId), (r.people as unknown[]).length]));
}

// Most recent resume (for template previews) plus the user's chosen template.
export async function latestResumeAndTemplate(userId: ObjectId) {
  const d = await db();
  const [r, u] = await Promise.all([
    d.collection("resumes").find({ userId }).sort({ updatedAt: -1 }).limit(1).next(),
    d.collection("users").findOne({ _id: userId }, { projection: { templateId: 1, customTemplate: 1 } }),
  ]);
  return { resume: r ? toResume(r) : null, templateId: (u?.templateId as string | undefined) ?? "classic", custom: u?.customTemplate as Custom | undefined };
}

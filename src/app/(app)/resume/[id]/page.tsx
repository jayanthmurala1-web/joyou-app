import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { jobIdParam, resumeForJob } from "@/lib/resumes";
import { currentUserId } from "@/lib/session";
import Editor from "./Editor";

// id is the job id: one saved resume per user per job.
// JSON round-trip: ObjectIds and Dates can't be passed to a client component.
export default async function EditResume({ params }: { params: Promise<{ id: string }> }) {
  const id = jobIdParam((await params).id);
  const userId = (await currentUserId())!;
  const [{ job, resume }, facts] = await Promise.all([
    resumeForJob(userId, id),
    db().then(d => d.collection("facts").find({ userId }, { projection: { text: 1, detail: 1 } }).toArray()),
  ]);
  if (!job || !resume) notFound();
  return <Editor initial={JSON.parse(JSON.stringify(resume))} job={JSON.parse(JSON.stringify(job))} facts={facts.map(f => ({ id: f._id.toString(), text: String(f.text), detail: String(f.detail ?? "") }))} />;
}

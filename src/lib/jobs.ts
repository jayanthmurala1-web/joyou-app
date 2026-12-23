import { env } from "./env";
import { jobsQuery, toJob, type ApiJob, type JobListing } from "./jobs-core";

// Jobs come from the Joyou Jobs service (JOBS_API_URL), never from this app's database.
// A user's saved resume keeps its own copy of the job (see resumes.job), so saved work survives the service being down or a job closing.
export type { JobListing };

const unavailable = () => new Error("The jobs service is not reachable right now. Try again in a minute.");

async function call(path: string): Promise<Response> {
  try { return await fetch(`${env.JOBS_API_URL}${path}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10_000) }); }
  catch { throw unavailable(); }
}

/** One job (open or closed), or null if the service doesn't know it. `open` says whether it is still on the company's board. */
export async function getJob(id: string): Promise<(JobListing & { open: boolean }) | null> {
  if (!id || id.length > 200) return null;
  const res = await call(`/v1/jobs/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw unavailable();
  const a = (await res.json()) as ApiJob;
  return { ...toJob(a), open: !!a.open };
}

/** A page of open jobs, newest first. See jobs/README.md for the filters. `total` is only returned when `page` is given. */
export async function listJobs(params: Record<string, string | number | boolean | undefined>): Promise<{ jobs: JobListing[]; total?: number } | { error: string }> {
  const res = await call(`/v1/jobs?${jobsQuery(params)}`);
  if (res.status === 400) return { error: ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Bad search" };
  if (!res.ok) throw unavailable();
  const d = (await res.json()) as { jobs: ApiJob[]; total?: number };
  return { jobs: d.jobs.map(toJob), total: d.total };
}

/** The part of a job we keep on the user's resume. */
export const snapshotOf = (j: JobListing & { open?: boolean }): JobListing => { const { open: _o, ...rest } = j; return rest; };

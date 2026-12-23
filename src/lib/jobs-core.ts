// Pure helpers for the jobs service (no network, no env), so they are unit-tested.
import type { Job } from "./types";

export type JobListing = Job & { country?: string; level?: string };

/** A job as the jobs service sends it. */
export type ApiJob = {
  id: string; title: string; company: string; location: string; country?: string; workplace: Job["workplace"]; employment_type: string; level?: string;
  experience_min_years: number; experience_max_years: number; posted_date: string; sponsors_visa: boolean | null; salary: string | null; url: string;
  description?: string; open?: boolean;
};

export const toJob = (a: ApiJob): JobListing => ({
  id: a.id, title: a.title, company: a.company, job_url: a.url, location: a.location, workplace: a.workplace, employment_type: a.employment_type,
  experience_min_years: a.experience_min_years, experience_max_years: a.experience_max_years, posted_date: a.posted_date,
  sponsors_visa: a.sponsors_visa, salary: a.salary, description: a.description ?? "", country: a.country, level: a.level,
});

/** Query string for the jobs service; empty values are left out. */
export const jobsQuery = (p: Record<string, string | number | boolean | undefined | null>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  return u.toString();
};

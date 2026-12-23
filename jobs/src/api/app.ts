import { Hono } from "hono";
import { encodeCursor, parseList } from "./query.ts";

export type JobDoc = Record<string, unknown> & { _id: string; posted_date: string };
export type Repo = {
  list(filter: Record<string, unknown>, o: { limit: number; skip: number; full: boolean }): Promise<JobDoc[]>;
  count(filter: Record<string, unknown>): Promise<number>;
  get(id: string): Promise<JobDoc | null>;
  health(): Promise<{ lastRun: { at: Date; [k: string]: unknown } | null; open: number }>;
};

const STALE_AFTER_MS = 36 * 3600_000; // the collector runs at least daily; two missed runs means something is wrong

// A job as listed: everything except the long description.
const summary = (j: JobDoc) => ({
  id: j._id, title: j.title, company: j.company, location: j.location, country: j.country, workplace: j.workplace,
  employment_type: j.employment_type, level: j.level, experience_min_years: j.experience_min_years, experience_max_years: j.experience_max_years,
  posted_date: j.posted_date, sponsors_visa: j.sponsors_visa, salary: j.salary, url: j.job_url,
});
const full = (j: JobDoc) => ({ ...summary(j), description: j.description, open: !!j.open });

export function createApp(repo: Repo) {
  const app = new Hono();
  // Public, read-only data: any website or app may read it.
  app.use("*", async (c, next) => { await next(); c.header("Access-Control-Allow-Origin", "*"); });

  app.get("/health", async c => {
    const { lastRun, open } = await repo.health();
    const ageMs = lastRun ? Date.now() - new Date(lastRun.at).getTime() : Infinity;
    const ok = ageMs < STALE_AFTER_MS;
    return c.json({ ok, open_jobs: open, last_run: lastRun, last_run_age_hours: lastRun ? Math.round(ageMs / 360_000) / 10 : null }, ok ? 200 : 503);
  });

  app.get("/v1/jobs", async c => {
    const p = parseList(new URL(c.req.url).searchParams);
    if (!p.ok) return c.json({ error: p.error }, 400);
    const [rows, total] = await Promise.all([repo.list(p.filter, { limit: p.limit + 1, skip: p.skip, full: p.full }), p.paged ? repo.count(p.filter) : undefined]);
    const page = rows.slice(0, p.limit);
    c.header("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return c.json({ ...(total !== undefined && { total }), jobs: page.map(p.full ? full : summary), next_cursor: rows.length > p.limit ? encodeCursor({ posted_date: page.at(-1)!.posted_date, _id: page.at(-1)!._id }) : null });
  });

  app.get("/v1/jobs/:id", async c => {
    const id = c.req.param("id");
    if (id.length > 200) return c.json({ error: "not found" }, 404);
    const job = await repo.get(id);
    if (!job) return c.json({ error: "not found" }, 404);
    c.header("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return c.json(full(job)); // closed jobs are returned too, with open:false, so saved work can still show them
  });

  app.notFound(c => c.json({ error: "not found" }, 404));
  app.onError((e, c) => { console.error("api error", e); return c.json({ error: "internal error" }, 500); });
  return app;
}

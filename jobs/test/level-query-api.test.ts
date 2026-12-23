import { test } from "node:test";
import assert from "node:assert/strict";
import { levelOf, normalize, type RawJob } from "../src/shared/jobs-parse.ts";
import { encodeCursor, parseList } from "../src/api/query.ts";
import { createApp, type JobDoc, type Repo } from "../src/api/app.ts";

test("levelOf: title and years decide entry / mid / senior", () => {
  assert.equal(levelOf("Senior Software Engineer", ""), "senior");
  assert.equal(levelOf("Software Engineer III", ""), "senior");
  assert.equal(levelOf("Staff Engineer", ""), "senior");
  assert.equal(levelOf("Software Engineer", "5+ years of experience building APIs"), "senior");
  assert.equal(levelOf("New Grad Software Engineer", ""), "entry");
  assert.equal(levelOf("SDE-1, Partner Engineering", ""), "entry");
  assert.equal(levelOf("Principal Software Engineer 1", ""), "senior");
  assert.equal(levelOf("Data Engineer 10x", ""), "mid");
  assert.equal(levelOf("Software Engineer, Intern", ""), "entry");
  assert.equal(levelOf("Software Engineer", "0-1 years of experience"), "entry");
  assert.equal(levelOf("Software Engineer", "2-4 years of experience"), "mid");
  assert.equal(levelOf("Software Engineer", "Build things."), "mid");
});

const raw = (over: Partial<RawJob> = {}): RawJob => ({ source: "greenhouse", token: "t", externalId: "1", company: "Co", title: "Software Engineer", location: "Bengaluru, India", countries: [], url: "https://x.test/1", description: "Build things.", workplace: null, employment: null, postedAt: null, salaryText: null, ...over });
test("normalize keeps every level now and tags it", () => {
  assert.equal(normalize(raw({ title: "Staff Software Engineer" }))!.level, "senior");
  assert.equal(normalize(raw({ title: "Software Engineer I" }))!.level, "entry");
  assert.equal(normalize(raw({ title: "Account Executive" })), null, "still not a tech role");
});

test("parseList: defaults to open India jobs, 20 per page", () => {
  const p = parseList(new URLSearchParams());
  assert.ok(p.ok);
  assert.equal(p.limit, 20);
  assert.deepEqual(p.filter, { $and: [{ open: true }, { country: "IN" }] });
});

test("parseList: country ALL drops the country limit; filters combine", () => {
  const p = parseList(new URLSearchParams("country=ALL&level=entry,mid&workplace=Remote&max_experience_years=2&q=react"));
  assert.ok(p.ok);
  const and = (p.filter as { $and: Record<string, unknown>[] }).$and;
  assert.ok(!and.some(c => "country" in c));
  assert.deepEqual(and.find(c => "level" in c), { level: { $in: ["entry", "mid"] } });
  assert.deepEqual(and.find(c => "workplace" in c), { workplace: { $in: ["Remote"] } });
  assert.deepEqual(and.find(c => "experience_min_years" in c), { experience_min_years: { $lte: 2 } });
  const or = and.find(c => "$or" in c)!.$or as Record<string, unknown>[];
  assert.deepEqual(or.map(c => Object.keys(c)[0]), ["title", "company", "location", "description"], "q searches the location too");
});

test("parseList: bad input is refused with a reason, regex characters are escaped", () => {
  for (const q of ["country=UK", "level=guru", "workplace=Moon", "max_experience_years=-1", "max_experience_years=abc", "limit=0", "limit=51", "limit=2.5", "cursor=!!!", `q=${"x".repeat(81)}`, `ids=${Array(51).fill("a").join(",")}`])
    assert.equal(parseList(new URLSearchParams(q)).ok, false, q);
  const p = parseList(new URLSearchParams("q=c%2B%2B%20(dev)"));
  assert.ok(p.ok);
  const or = (p.filter as { $and: { $or?: { title: { $regex: string } }[] }[] }).$and.find(c => c.$or)!.$or![0];
  assert.equal(or.title.$regex, "c\\+\\+ \\(dev\\)");
});

test("parseList: a cursor continues after that job, newest first", () => {
  const cur = encodeCursor({ posted_date: "2026-12-01", _id: "greenhouse:t:5" });
  const p = parseList(new URLSearchParams(`cursor=${cur}`));
  assert.ok(p.ok);
  assert.deepEqual((p.filter as { $and: unknown[] }).$and.at(-1), { $or: [{ posted_date: { $lt: "2026-12-01" } }, { posted_date: "2026-12-01", _id: { $lt: "greenhouse:t:5" } }] });
});

const doc = (n: number, over: Partial<JobDoc> = {}): JobDoc => ({ _id: `greenhouse:t:${n}`, posted_date: `2026-12-${String(30 - n).padStart(2, "0")}`, title: `Job ${n}`, company: "Co", location: "Bengaluru", country: "IN", workplace: "Hybrid", employment_type: "Full-time", level: "entry", experience_min_years: 0, experience_max_years: 2, sponsors_visa: null, salary: null, job_url: `https://x.test/${n}`, description: "secret long text", open: true, ...over });
const fakeRepo = (docs: JobDoc[], lastRun: Date | null = new Date()): Repo => ({
  list: async (_f, { limit, skip }) => docs.slice(skip, skip + limit),
  count: async () => docs.length,
  get: async id => docs.find(d => d._id === id) ?? null,
  health: async () => ({ lastRun: lastRun ? { at: lastRun, boards: 140 } : null, open: docs.length }),
});

test("GET /v1/jobs: lists summaries without descriptions, pages with a cursor, is cacheable and public", async () => {
  const app = createApp(fakeRepo([doc(1), doc(2), doc(3)]));
  const res = await app.request("/v1/jobs?limit=2");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  assert.match(res.headers.get("cache-control") ?? "", /s-maxage=300/);
  const body = await res.json() as { jobs: Record<string, unknown>[]; next_cursor: string | null };
  assert.equal(body.jobs.length, 2);
  assert.ok(!("description" in body.jobs[0]), "list rows never carry the long description");
  assert.equal(body.jobs[0].id, "greenhouse:t:1");
  assert.equal(body.jobs[0].url, "https://x.test/1");
  assert.ok(body.next_cursor, "a third job exists, so there is a next page");
  const last = await (await createApp(fakeRepo([doc(1)])).request("/v1/jobs")).json() as { next_cursor: unknown };
  assert.equal(last.next_cursor, null);
});

test("GET /v1/jobs: bad input is a 400 with a reason", async () => {
  const res = await createApp(fakeRepo([])).request("/v1/jobs?limit=500");
  assert.equal(res.status, 400);
  assert.match(((await res.json()) as { error: string }).error, /limit/);
});

test("GET /v1/jobs/:id: full job including closed ones; unknown id is 404", async () => {
  const app = createApp(fakeRepo([doc(1), doc(2, { open: false })]));
  const one = await (await app.request("/v1/jobs/greenhouse%3At%3A1")).json() as Record<string, unknown>;
  assert.equal(one.description, "secret long text");
  assert.equal(one.open, true);
  const closed = await (await app.request("/v1/jobs/greenhouse%3At%3A2")).json() as Record<string, unknown>;
  assert.equal(closed.open, false);
  assert.equal((await app.request("/v1/jobs/nope")).status, 404);
  assert.equal((await app.request("/elsewhere")).status, 404);
});

test("GET /health: 200 after a recent run; 503 when the collector has gone quiet or never ran", async () => {
  const fresh = await createApp(fakeRepo([doc(1)])).request("/health");
  assert.equal(fresh.status, 200);
  assert.equal(((await fresh.json()) as { ok: boolean }).ok, true);
  const stale = await createApp(fakeRepo([doc(1)], new Date(Date.now() - 48 * 3600_000))).request("/health");
  assert.equal(stale.status, 503);
  assert.equal((await createApp(fakeRepo([], null)).request("/health")).status, 503);
});

test("a failing database is a 500 with no details", async () => {
  const broken: Repo = { list: async () => { throw new Error("mongodb://user:secret@host exploded"); }, count: async () => 0, get: async () => null, health: async () => ({ lastRun: null, open: 0 }) };
  const res = await createApp(broken).request("/v1/jobs");
  assert.equal(res.status, 500);
  assert.equal(await res.text(), JSON.stringify({ error: "internal error" }));
});

test("parseList: location, min experience, visa, page and full", () => {
  const p = parseList(new URLSearchParams("location=Bengaluru&min_experience_years=2&sponsors_visa=true&page=3&limit=30"));
  assert.ok(p.ok);
  assert.equal(p.skip, 60);
  assert.equal(p.paged, true);
  const and = (p.filter as { $and: Record<string, unknown>[] }).$and;
  assert.deepEqual(and.find(c => "location" in c), { location: { $regex: "Bengaluru", $options: "i" } });
  assert.deepEqual(and.find(c => "experience_min_years" in c), { experience_min_years: { $gte: 2 } });
  assert.deepEqual(and.find(c => "sponsors_visa" in c), { sponsors_visa: true });
  const f = parseList(new URLSearchParams("full=1&limit=200"));
  assert.ok(f.ok && f.full && f.limit === 200);
  for (const q of ["limit=200", "page=0", "page=2.5", "page=1000&limit=50", "page=2&cursor=abc", "min_experience_years=99", `location=${"x".repeat(81)}`])
    assert.equal(parseList(new URLSearchParams(q)).ok, false, q);
});

test("GET /v1/jobs?page=2: skips ahead and reports the total; full=1 includes descriptions", async () => {
  const app = createApp(fakeRepo([doc(1), doc(2), doc(3)]));
  const body = await (await app.request("/v1/jobs?page=2&limit=2")).json() as { total: number; jobs: { id: string }[] };
  assert.equal(body.total, 3);
  assert.deepEqual(body.jobs.map(j => j.id), ["greenhouse:t:3"]);
  assert.ok(!("total" in (await (await app.request("/v1/jobs")).json() as object)), "no total unless paged (saves a count query)");
  const fullBody = await (await app.request("/v1/jobs?full=1&limit=2")).json() as { jobs: Record<string, unknown>[] };
  assert.equal(fullBody.jobs[0].description, "secret long text");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { jobsQuery, toJob, type ApiJob } from "./jobs-core.ts";

const api: ApiJob = { id: "greenhouse:t:1", title: "Software Engineer", company: "Co", location: "Bengaluru", country: "IN", workplace: "Hybrid", employment_type: "Full-time",
  level: "entry", experience_min_years: 0, experience_max_years: 2, posted_date: "2026-12-01", sponsors_visa: null, salary: null, url: "https://x.test/1", description: "Build things." };

test("toJob maps the service's job to the app's Job (url becomes job_url)", () => {
  const j = toJob(api);
  assert.equal(j.id, "greenhouse:t:1");
  assert.equal(j.job_url, "https://x.test/1");
  assert.equal(j.description, "Build things.");
  assert.equal(j.country, "IN");
  assert.equal(toJob({ ...api, description: undefined }).description, "", "list rows have no description");
});

test("jobsQuery leaves out empty values and encodes the rest", () => {
  assert.equal(jobsQuery({ q: "c++ dev", page: 2, workplace: "", location: undefined, full: 1 }), "q=c%2B%2B+dev&page=2&full=1");
  assert.equal(jobsQuery({}), "");
});

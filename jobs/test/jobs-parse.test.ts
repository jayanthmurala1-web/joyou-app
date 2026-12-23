import { test } from "node:test";
import assert from "node:assert/strict";
import { employmentOf, htmlToText, isUS, normalize as normalizeJob, salaryFrom, sponsorsVisa, workplaceOf, yearsRequired, type RawJob } from "../src/shared/jobs-parse.ts";

// These tests were written with US and India both collected, so that stays their default.
const normalize = (raw: RawJob, enabled: readonly ("US" | "IN")[] = ["US", "IN"]) => normalizeJob(raw, enabled);

test("htmlToText decodes Greenhouse's escaped HTML", () => {
  assert.equal(htmlToText("&lt;h2&gt;&lt;strong&gt;Who we are&lt;/strong&gt;&lt;/h2&gt;&lt;p&gt;We build &amp;amp; ship.&lt;/p&gt;"), "Who we are\nWe build & ship.");
  assert.equal(htmlToText("<ul><li>Go</li><li>SQL</li></ul>"), "- Go\n- SQL");
});

test("isUS: source country hints win, then the location text", () => {
  assert.equal(isUS("Singapore, Singapore", ["SG"]), false);
  assert.equal(isUS("New York, NY", ["US"]), true);
  for (const l of ["San Francisco, CA", "Seattle, San Francisco, New York City", "Remote - US", "Remote (US)", "Austin, Texas", "United States", "NYC", "Remote"])
    assert.equal(isUS(l), true, l);
  for (const l of ["London, UK", "Toronto, Canada", "Bengaluru", "Remote - EMEA", "Berlin", "Dublin, Ireland", "", "Remote - Italy", "Remote, Brazil"])
    assert.equal(isUS(l), false, l);
  assert.equal(isUS("New York or London"), true, "mixed locations that include the US count");
});

test("yearsRequired picks the smallest requirement", () => {
  assert.deepEqual(yearsRequired("2+ years of experience with Python and 5+ years of industry experience"), { min: 2, max: 4 });
  assert.deepEqual(yearsRequired("3-5 years of software engineering experience"), { min: 3, max: 5 });
  assert.equal(yearsRequired("We were founded 10 years ago."), null);
});

test("sponsorsVisa reads clear statements only", () => {
  assert.equal(sponsorsVisa("We are unable to sponsor visas for this role."), false);
  assert.equal(sponsorsVisa("Candidates must be authorized to work without sponsorship."), false);
  assert.equal(sponsorsVisa("This role is not eligible for visa sponsorship."), false);
  assert.equal(sponsorsVisa("We will sponsor visas for qualified candidates."), true);
  assert.equal(sponsorsVisa("Visa sponsorship is available."), true);
  assert.equal(sponsorsVisa("Great benefits and snacks."), null);
});

test("salaryFrom normalises ranges and ignores junk", () => {
  assert.equal(salaryFrom("$250K – $445K • Offers Equity", ""), "$250k - $445k");
  assert.equal(salaryFrom(null, "The base salary range is $120,000 - $160,000 per year."), "$120k - $160k");
  assert.equal(salaryFrom(null, "Raised $5 - $10 million"), null);
  assert.equal(salaryFrom(null, "No pay info"), null);
});

test("workplace and employment type", () => {
  assert.equal(workplaceOf("remote", "Anywhere"), "Remote");
  assert.equal(workplaceOf(null, "San Francisco, CA (Hybrid)"), "Hybrid");
  assert.equal(workplaceOf("OnSite", "Austin, TX"), "Onsite");
  assert.equal(employmentOf("Intern", "Software Engineer"), "Internship");
  assert.equal(employmentOf("FullTime", "Software Engineer"), "Full-time");
});

const raw = (o: Partial<RawJob>): RawJob => ({ source: "greenhouse", token: "acme", company: "Acme", externalId: "1", title: "Software Engineer",
  location: "San Francisco, CA", countries: [], description: "Build APIs. 1+ years of experience.", url: "https://acme.com/jobs/1", postedAt: "2026-10-01T10:00:00Z", ...o });

test("normalize keeps early-career US tech roles and drops the rest", () => {
  const j = normalize(raw({}))!;
  assert.equal(j._id, "greenhouse:acme:1");
  assert.equal(j.board, "greenhouse:acme");
  assert.equal(j.posted_date, "2026-10-01");
  assert.equal(j.experience_min_years, 1);
  assert.equal(normalize(raw({ title: "Account Executive" })), null, "not a tech role");
  assert.equal(normalize(raw({ location: "London, UK" })), null, "not US");
  assert.equal(normalize(raw({ title: "Senior Software Engineer" }))!.level, "senior", "senior jobs are kept now, tagged by level");
  assert.equal(normalize(raw({ url: "" })), null, "no apply link");
});

test("audit regressions: sales, recruiting, ops and leaders are dropped", () => {
  for (const title of ["Large User Sales Managers, Platform Partnerships", "Technical Sourcer, Engineering", "Deal Operations Analyst", "Propulsion Test Technician I", "Sales Engineer, Italy", "Data Scientist, Policy", "Data Center Asset Management, Commercial Associate", "Data Center Operations Analyst"])
    assert.equal(normalize(raw({ title })), null, title);
  for (const title of ["Support Engineer, U.S. Government Support", "Hardware Engineer (FPGA/ASIC)", "Data Scientist", "Frontend Software Engineering Intern 2027", "DevOps Engineer"])
    assert.notEqual(normalize(raw({ title })), null, title);
});

import { isIndia } from "../src/shared/jobs-parse.ts";
test("isIndia: Indian cities and states match, Indiana does not", () => {
  for (const l of ["Bengaluru", "Bangalore, Karnataka", "Remote - India", "Mumbai / Bangalore", "Gandhinagar", "tamil nadu", "Hyderabad, India"]) assert.equal(isIndia(l), true, l);
  for (const l of ["Indianapolis, Indiana", "Indiana", "London, UK", "Remote", "New York, NY", ""]) assert.equal(isIndia(l), false, l);
  assert.equal(isIndia("Somewhere", ["IN"]), true, "country hint wins");
  assert.equal(isIndia("Pune", ["SG"]), false, "country hint wins");
});

test("normalize keeps India jobs tagged IN, US jobs tagged US, and drops the rest", () => {
  const r = (location: string, countries: string[] = []): RawJob => ({ source: "greenhouse", token: "t", externalId: "1", company: "Co", title: "Software Engineer", location, countries, url: "https://x.test/1", description: "Build things.", workplace: null, employment: null, postedAt: null, salaryText: null });
  const both = ["US", "IN"] as const, indiaOnly = ["IN"] as const;
  assert.equal(normalize(r("Bengaluru, India"), both)!.country, "IN");
  assert.equal(normalize(r("Bangalore", ["IN"]), both)!.country, "IN");
  assert.equal(normalize(r("San Francisco, CA"), both)!.country, "US");
  assert.equal(normalize(r("Mumbai or New York"), both)!.country, "US", "a job in both counts as US when both are on");
  assert.equal(normalize(r("London, UK"), both), null);
  assert.equal(normalize(r("Singapore", ["SG"]), both), null);
  // US paused (the default now): US jobs are dropped, and a job in both countries is kept as India
  assert.equal(normalize(r("San Francisco, CA"), indiaOnly), null);
  assert.equal(normalize(r("Mumbai or New York"), indiaOnly)!.country, "IN");
  assert.equal(normalize(r("Bengaluru, India"), indiaOnly)!.country, "IN");
});


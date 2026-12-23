import { test } from "node:test";
import assert from "node:assert/strict";
import { ResumeEdit, ResumeInput, addSkill, resumeProblems } from "./resume.ts";

const facts = new Map([
  ["f1", "taskflow-api (TypeScript, Express): Built a REST API with 40 endpoints and 12 tables."],
  ["f2", "Acme Intern (Jun 2025 - Aug 2025): Built a React dashboard used by 3 teams for weekly planning."],
  ["f3", "Wrote Docker images for the API."],
  ["f4", "AWS Cloud Practitioner certification, 2025."],
  ["f5", "notes-app: 2,000 users signed up in the first month."],
]);
const bullet = (text: string, fact_id = "f1") => ({ text, fact_id });
const SUMMARY = "Backend engineer focused on typed web APIs. Designed a REST service with clear contracts. Ships tested code in small steps.";
const base = (bullets: { text: string; fact_id: string }[], extra = {}) => ResumeInput.parse({
  headline: "Backend Engineer | TypeScript, Node.js", summary: SUMMARY, skills: [{ label: "Languages", items: "TypeScript" }],
  experience: [], projects: [{ name: "taskflow", bullets }], education: [], ...extra,
});
const API = "Designed a TypeScript REST API exposing 40 endpoints over 12 tables so planning tools could share one consistent data model.";
const DASH = "Shipped a React dashboard that 3 teams adopted for weekly planning, replacing scattered spreadsheets with one shared view of tasks.";
const has = (r: ReturnType<typeof base>, re: RegExp, jd = "") => resumeProblems(r, facts, jd).some(p => re.test(p));

test("a tailored resume citing the user's own facts passes", () => {
  assert.deepEqual(resumeProblems(base([bullet(API), bullet(DASH, "f2")]), facts), []);
});

test("bullet citing someone else's fact is rejected", () => {
  assert.ok(has(base([bullet(API, "f9")]), /not one of this user's facts/));
});

test("buzzwords are rejected", () => {
  const r = base([bullet(API)], { summary: "Results-driven engineer. Leveraged React daily. Ships tested code." });
  const p = resumeProblems(r, facts);
  assert.ok(p.some(x => x.includes("results-driven")) && p.some(x => x.includes("leveraged")));
});

test("every bullet needs a different opening verb", () => {
  assert.ok(has(base([bullet(API), bullet(DASH.replace("Shipped", "Designed"), "f2")]), /start with "designed"/));
});

test("bullets must be 15 to 30 words", () => {
  assert.ok(has(base([bullet("Designed a REST API with 40 endpoints.")]), /has 7 words/));
  assert.ok(has(base([bullet(API + " " + API)]), /words\. Use 15 to 30/));
});

test("weak openers are rejected", () => {
  assert.ok(has(base([bullet("Worked on " + API.slice(9))]), /opens weakly/));
});

test("pronouns, brackets and dashes are rejected; US the country is fine", () => {
  assert.ok(has(base([bullet(API.replace("so planning", "so our planning"))]), /pronoun, bracket or dash/));
  assert.ok(has(base([bullet(API.replace("40 endpoints", "40 endpoints (REST)"))]), /pronoun, bracket or dash/));
  assert.ok(has(base([bullet(API.replace(" so ", " — so "))]), /pronoun, bracket or dash/));
  assert.ok(!has(base([bullet(API)], { headline: "Backend Engineer | TypeScript, US remote" }), /pronoun/));
});

test("summary must be 3 to 4 sentences; headline can't mention graduation", () => {
  assert.ok(has(base([bullet(API)], { summary: "Backend engineer." }), /summary has 1 sentence/));
  assert.ok(has(base([bullet(API)], { headline: "Software Engineer, Graduated 2026" }), /graduation/));
});

test("duplicate skills, project subtitles and tech lines are rejected", () => {
  assert.ok(has(base([bullet(API)], { skills: [{ label: "A", items: "React, Docker" }, { label: "B", items: "react" }] }), /listed twice/));
  assert.ok(has(base([bullet(API)], { projects: [{ name: "taskflow | Task API", bullets: [bullet(API)] }] }), /name only/));
  assert.ok(has(base([bullet(API)], { projects: [{ name: "taskflow", tech: "TS", bullets: [bullet(API)] }] }), /leave "tech" empty/));
});

test("current roles use present tense", () => {
  const exp = (when: string) => ({ experience: [{ title: "Intern", org: "Acme", when, bullets: [bullet(DASH.replace("Shipped", "Launched"), "f2")] }] });
  assert.ok(has(base([bullet(API)], exp("Jun 2025 - Present")), /present tense/));
  assert.ok(!has(base([bullet(API)], exp("Jun 2025 - Aug 2025")), /present tense/));
});

test("numbers and user claims must come from the cited fact", () => {
  assert.ok(has(base([bullet(API.replace("40 endpoints", "45 endpoints"))]), /uses 45/));
  assert.ok(has(base([bullet(API.replace("so planning tools", "so 500 users"))]), /500/));
  assert.ok(has(base([bullet(API.replace("planning tools", "customers"))]), /claims "customers"/));
  assert.ok(has(base([bullet(API.replace("planning tools", "faculty members"))]), /mentions faculty, members/));
  assert.ok(!has(base([bullet(API)]), /mentions/));
  // "2,000" in the fact matches "2000" in the bullet; "users" is backed by the fact.
  assert.ok(!has(base([bullet(API), bullet("Grew a notes app to 2000 users within its first month by shipping weekly releases and fixing reported bugs quickly.", "f5")]), /doesn't contain|claims "users"/));
});

test("job keyword the user has but the resume omits is flagged", () => {
  const r = base([bullet(API), bullet(DASH, "f2")]);
  assert.ok(has(r, /Docker/, "We use TypeScript and Docker. Kubernetes nice to have."), "Docker is in the facts, so leaving it out is flagged");
  assert.ok(!has(r, /Kubernetes/, "We use TypeScript and Docker. Kubernetes nice to have."), "Kubernetes isn't in the facts, so it must not be pushed");
});

test("schema blocks HTML-ish extras, missing citations and AI-supplied contact info", () => {
  const good = { headline: "x", summary: "y", skills: [{ label: "a", items: "b" }], experience: [], projects: [], education: [] };
  assert.equal(ResumeInput.safeParse({ ...good, html: "<b>x</b>" }).success, false);
  assert.equal(ResumeInput.safeParse({ ...good, email: "a@b.c" }).success, false);
  assert.equal(ResumeInput.safeParse({ ...good, achievements: [{ text: "Won" }] }).success, false);
});

test("custom sections must be ones the user created, and cite facts", () => {
  const r = base([bullet(API)], { extra_sections: [{ title: "Certifications", bullets: [{ text: "AWS Cloud Practitioner certification, 2025.", fact_id: "f4" }] }] });
  assert.deepEqual(resumeProblems(r, facts, "", ["certifications"]), []);
  assert.ok(resumeProblems(r, facts, "", []).some(p => p.includes("isn't one the user created")));
  const bad = base([bullet(API)], { extra_sections: [{ title: "Certifications", bullets: [{ text: "Fake cert.", fact_id: "f99" }] }] });
  assert.ok(resumeProblems(bad, facts, "", ["Certifications"]).some(p => p.includes("not one of this user's facts")));
});

test("project names must read like names, not repo slugs", () => {
  const named = (name: string) => base([bullet(API)], { projects: [{ name, bullets: [bullet(API)] }] });
  assert.equal(has(named("captap_qa_testing"), /repo name/), true);
  assert.equal(has(named("my-cool-app"), /repo name/), true);
  assert.equal(has(named("CapTap QA Testing"), /repo name/), false);
  assert.equal(has(named("Next.js"), /repo name/), false);
});

test("long dashes are rejected in names and skills too", () => {
  assert.equal(has(base([bullet(API)], { skills: [{ label: "Web — Backend", items: "TypeScript" }] }), /long dash/), true);
  assert.equal(has(base([bullet(API)], { projects: [{ name: "Taskflow – API", bullets: [bullet(API)] }] }), /long dash/), true);
});

test("addSkill adds a confirmed skill once, into Tools or a new group", () => {
  const s = [{ label: "Languages", items: "TypeScript" }];
  assert.deepEqual(addSkill(s, "Docker"), [...s, { label: "Tools", items: "Docker" }]);
  assert.deepEqual(addSkill([...s, { label: "Tools", items: "Git" }], "Docker")[1], { label: "Tools", items: "Git, Docker" });
  assert.equal(addSkill(s, "TypeScript"), s);
});

test("editor keeps project links but only safe web addresses", () => {
  const edit = (links: string[]) => ResumeEdit.safeParse({ headline: "x", summary: "y", skills: [{ label: "a", items: "b" }], experience: [], projects: [{ name: "P", bullets: [], links }] }).success;
  assert.equal(edit(["github.com/jdoe/taskflow", "taskflow.dev"]), true);
  assert.equal(edit(["javascript:alert(1)"]), false);
  assert.equal(edit(["https://taskflow.dev/app"]), true);
  assert.equal(edit(["data:text/html,<script>"]), false);
});

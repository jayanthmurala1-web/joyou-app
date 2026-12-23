import { test } from "node:test";
import assert from "node:assert/strict";
import { Cv, Url, cvFacts, linkLabel, span } from "./cv.ts";
import { fillIdentity } from "./resume-fill.ts";
import { ResumeInput } from "./resume.ts";

test("Url: adds https, upgrades http, rejects script and junk", () => {
  assert.equal(Url.parse("github.com/you"), "https://github.com/you");
  assert.equal(Url.parse("http://you.com"), "https://you.com");
  assert.equal(Url.parse(""), "");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "mailto:a@b.com", "not a link", "https://x.com/\"onmouseover"])
    assert.equal(Url.safeParse(bad).success, false, bad);
});

test("span formats months, years and present", () => {
  assert.equal(span("2024-06", "2024-07"), "Jun 2024 - Jul 2024");
  assert.equal(span("2025-10", "", true), "Oct 2025 - Present");
  assert.equal(span("2022", "2026"), "2022 - 2026");
});

test("linkLabel matches how resumes name links", () => {
  assert.equal(linkLabel("https://github.com/a/b", "project"), "GitHub");
  assert.equal(linkLabel("https://paperpilot.app", "project"), "Live");
  assert.equal(linkLabel("https://leetcode.com/u/a", "achievement"), "Profile");
  assert.equal(linkLabel("https://drive.google.com/x", "achievement"), "Certificate");
});

const cv = Cv.parse({
  links: { github: "github.com/jdoe" },
  education: [{ id: "edu00001", school: "Vishnu Institute of Technology", degree: "B.Tech", field: "ECE", start: "2022", end: "2026", grade: "8.1/10" }],
  experience: [{ id: "exp00001", title: "AI Product Intern", company: "Intants", type: "Internship", location: "Remote", start: "2026-03", current: true, details: "Built a SQL tool over 200+ tables", link: "intants.com/cert/1" }],
  projects: [{ id: "prj00001", name: "PaperPilot", live: "paperpilot.app", github: "github.com/jdoe/paperpilot", details: "Grades answers in 3 to 5 seconds" }],
});

test("cvFacts: one fact per entry with readable header, full details and links", () => {
  const f = cvFacts(cv);
  assert.deepEqual(f.map(x => x.ref), ["edu:edu00001", "exp:exp00001", "proj:prj00001"]);
  assert.equal(f[0].text, "B.Tech, ECE, Vishnu Institute of Technology. 2022 - 2026. Grade: 8.1/10");
  assert.equal(f[1].text, "AI Product Intern, Intants (Internship, Remote, Mar 2026 - Present)");
  assert.equal(f[1].detail, "Built a SQL tool over 200+ tables");
  assert.deepEqual(f[2].links, ["https://paperpilot.app", "https://github.com/jdoe/paperpilot"]);
});

test("fillIdentity: titles, dates, education and links come from the record, never the AI", () => {
  const refs = new Map([["F1", "exp:exp00001"], ["F2", "proj:prj00001"]]);
  const r = ResumeInput.parse({
    headline: "x", summary: "y", skills: [{ label: "a", items: "b" }],
    experience: [{ fact_id: "F1", title: "CTO", org: "Google", when: "2010 - 2026", bullets: [{ text: "t", fact_id: "F1" }] }],
    projects: [{ name: "paperpilot_v2", bullets: [{ text: "t", fact_id: "F2" }] }],
    education: [{ school: "University of Texas", degree: "B.S.", when: "2026" }],
  });
  const out = fillIdentity(r, cv, id => refs.get(id));
  assert.deepEqual(out.problems, []);
  assert.deepEqual([out.experience[0].title, out.experience[0].org, out.experience[0].when, out.experience[0].where, out.experience[0].link],
    ["AI Product Intern", "Intants", "Mar 2026 - Present", "Remote, Internship", "https://intants.com/cert/1"]);
  assert.deepEqual(out.projects[0], { name: "PaperPilot", links: ["https://paperpilot.app", "https://github.com/jdoe/paperpilot"] });
  assert.equal(out.education[0].school, "Vishnu Institute of Technology"); // the AI's "University of Texas" is ignored
});

test("fillIdentity: a role not in the record is rejected", () => {
  const r = ResumeInput.parse({ headline: "x", summary: "y", skills: [{ label: "a", items: "b" }],
    experience: [{ title: "Senior Engineer", org: "Made Up Inc", bullets: [{ text: "t", fact_id: "F9" }] }], projects: [] });
  assert.equal(fillIdentity(r, cv, () => undefined).problems.length, 1);
});

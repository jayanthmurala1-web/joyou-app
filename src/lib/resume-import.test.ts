import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { cleanSkills, isPdf, pdfLinks, toCv } from "./resume-import.ts";

const blank = { phone: "", city: "", region: "", country: "", linkedin: "", github: "", portfolio: "" };

test("toCv keeps valid entries, drops bad links and dates, never fails the whole resume", () => {
  const cv = toCv({
    contact: { ...blank, github: "github.com/jdoe", linkedin: "javascript:alert(1)" },
    education: [{ school: "Vishnu Institute of Technology", degree: "B.Tech", field: "ECE", start: "2022", end: "2026", grade: "8.1/10" }, { school: "", degree: "x", field: "", start: "", end: "", grade: "" }],
    experience: [{ title: "AI Product Intern", company: "Intants", type: "Internship", location: "Remote", start: "2026-03", end: "Sep 2026", current: false, details: "Built a SQL tool", link: "not a link" }],
    projects: [{ name: "PaperPilot", live: "paperpilot.app", github: "https://github.com/jdoe/paperpilot", stack: "Next.js", details: "Grades answers" }],
    achievements: [{ title: "Solved 112 LeetCode problems", link: "leetcode.com/u/jdoe", details: "" }],
    skills: [],
  });
  assert.equal(cv.links.github, "https://github.com/jdoe");
  assert.equal(cv.links.linkedin, "");
  assert.equal(cv.education.length, 1); // the entry with no college is dropped
  assert.equal(cv.experience[0].end, ""); // "Sep 2026" isn't YYYY-MM
  assert.equal(cv.experience[0].link, "");
  assert.equal(cv.projects[0].live, "https://paperpilot.app");
  assert.equal(cv.achievements[0].link, "https://leetcode.com/u/jdoe");
});

test("cleanSkills trims, dedupes case-insensitively and drops blanks", () => {
  assert.deepEqual(cleanSkills(["  TypeScript ", "typescript", "  ", "Docker"]), ["TypeScript", "Docker"]);
});

test("isPdf checks the file's magic bytes, not its name", () => {
  assert.equal(isPdf(Buffer.from("%PDF-1.7 ...")), true);
  assert.equal(isPdf(Buffer.from("<html>")), false);
});

test("pdfLinks finds hyperlinks in plain and compressed objects, keeps only web/mailto", () => {
  const packed = deflateSync(Buffer.from("<< /A << /S /URI /URI (https://github.com/jdoe/paperpilot) >> >>"));
  const pdf = Buffer.concat([
    Buffer.from("%PDF-1.7\n<< /URI (https://paperpilot.app/) >>\n<< /URI (javascript:alert\(1\)) >>\n<< /URI (mailto:a@b.com) >>\n1 0 obj << /Filter /FlateDecode >> stream\n"),
    packed, Buffer.from("\nendstream\n<< /URI (https://paperpilot.app/) >>"),
  ]);
  assert.deepEqual(pdfLinks(pdf), ["https://paperpilot.app/", "mailto:a@b.com", "https://github.com/jdoe/paperpilot"]);
});

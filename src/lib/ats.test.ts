import { test } from "node:test";
import assert from "node:assert/strict";
import { atsCheck, mentions, rankJobs } from "./ats.ts";
import { sampleResume } from "./sample-resume.ts";

test("keyword matching respects word boundaries", () => {
  assert.equal(mentions("Java and SQL", "Java"), true);
  assert.equal(mentions("JavaScript only", "Java"), false);
  assert.equal(mentions("We use C++ daily", "C++"), true);
  assert.equal(mentions("Node.js backend", "Node.js"), true);
});

test("atsCheck finds missing keywords and buzzwords", () => {
  const r = structuredClone(sampleResume);
  r.experience[0].bullets.push({ text: "Spearheaded synergy across teams" });
  const res = atsCheck(r, "React, TypeScript, Docker");
  assert.deepEqual(res.missing, ["Docker"]);
  assert.equal(res.score, 67);
  assert.ok(res.issues.some(i => i.level === "fail" && i.msg.includes("spearheaded")));
});

test("rankJobs puts jobs matching the user's skills first, newest breaks ties", () => {
  const jobs = [
    { id: "old-match", description: "We use React and TypeScript.", posted_date: "2026-01-01" },
    { id: "java", description: "Java and Spring Boot shop.", posted_date: "2026-11-01" },
    { id: "new-match", description: "React, TypeScript daily.", posted_date: "2026-10-01" },
    { id: "half", description: "React and Kubernetes.", posted_date: "2026-11-02" },
  ];
  const r = rankJobs(jobs, "Built a React app in TypeScript.");
  assert.deepEqual(r.map(x => x.job.id), ["new-match", "old-match", "half", "java"]);
  assert.equal(r[0].match, 100);
  assert.deepEqual(r[2].missing, ["Kubernetes"]);
  assert.equal(r[3].match, 0);
});

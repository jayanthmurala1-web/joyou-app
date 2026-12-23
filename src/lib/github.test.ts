import { test } from "node:test";
import assert from "node:assert/strict";
import { pickDocs, projectLinks, reposToFacts, stackFrom, type Repo } from "./github.ts";

const repo = (o: Partial<Repo>): Repo => ({
  full_name: "u/x", name: "x", description: null, language: null, topics: [], stargazers_count: 0, fork: false, archived: false, private: false, ...o,
});

test("reposToFacts keeps only real public repos and dedupes languages", () => {
  const facts = reposToFacts([
    repo({ full_name: "u/api", name: "api", description: "Task API", language: "TypeScript", topics: ["rest"], stargazers_count: 3 }),
    repo({ full_name: "u/cli", name: "cli", language: "TypeScript", stargazers_count: 1 }),
    repo({ full_name: "u/empty", name: "empty", language: "Python" }),
    repo({ full_name: "u/fork", name: "fork", fork: true, language: "Go" }),
    repo({ full_name: "u/old", name: "old", archived: true, language: "Rust" }),
    repo({ full_name: "u/secret", name: "secret", private: true, language: "Java" }),
  ]);
  assert.deepEqual(facts.map(f => f.ref), ["repo:u/api", "repo:u/cli", "lang:TypeScript"]);
  assert.equal(facts[0].text, "api: Task API. Built with TypeScript. Topics: rest. 3 GitHub stars.");
  assert.equal(facts[1].text, "cli: No description. Built with TypeScript. 1 GitHub star.");
});

test("fact text never exceeds 500 characters", () => {
  const [f] = reposToFacts([repo({ description: "a".repeat(800) })]);
  assert.equal(f.text.length, 500);
});

test("pickDocs reads real docs, skips boilerplate and deep folders", () => {
  assert.deepEqual(pickDocs(["README.md", "AGENTS.md", "CLAUDE.md", "ARCHITECTURE.md", "LICENSE.md", "CONTRIBUTING.md", "docs/setup.md", "docs/api/deep.md", "src/notes.md", "index.ts"]),
    ["ARCHITECTURE.md", "docs/setup.md"]);
});

test("stackFrom lists package.json dependencies and survives bad JSON", () => {
  assert.equal(stackFrom("package.json", JSON.stringify({ dependencies: { next: "16", react: "19" }, devDependencies: { jest: "30" } })), "package.json dependencies: next, react, jest");
  assert.equal(stackFrom("package.json", "{not json"), "");
  assert.match(stackFrom("requirements.txt", "fastapi\nuvicorn"), /^requirements.txt:\nfastapi/);
});

test("projectLinks: live site first, only real http(s) homepages", () => {
  assert.deepEqual(projectLinks("jdoe/taskflow", "https://taskflow.dev/"), ["https://taskflow.dev", "https://github.com/jdoe/taskflow"]);
  assert.deepEqual(projectLinks("jdoe/taskflow", "javascript:alert(1)"), ["https://github.com/jdoe/taskflow"]);
  assert.deepEqual(projectLinks("jdoe/taskflow", "not a url"), ["https://github.com/jdoe/taskflow"]);
  assert.deepEqual(projectLinks("jdoe/taskflow", null), ["https://github.com/jdoe/taskflow"]);
});

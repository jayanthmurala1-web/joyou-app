import { test } from "node:test";
import assert from "node:assert/strict";
import { ContactInput, SaveContacts, contactProblems } from "./contacts.ts";

const ok = { name: "Priya Shah", title: "Engineering Manager, Platform", why: "Leads the team hiring for this role.", source: "linkedin",
  profile_url: "https://www.linkedin.com/in/priya", channel: "linkedin", message: "Hi Priya, I applied for the Platform SWE role. I built a 40-endpoint API in TypeScript. Open to a 15-minute chat?" };

test("valid contact passes schema and quality checks", () => {
  const c = ContactInput.parse(ok);
  assert.deepEqual(contactProblems([c]), []);
});

test("unsafe links and extra fields are rejected", () => {
  assert.equal(ContactInput.safeParse({ ...ok, profile_url: "javascript:alert(1)" }).success, false);
  assert.equal(ContactInput.safeParse({ ...ok, profile_url: "http://example.com" }).success, false);
  assert.equal(ContactInput.safeParse({ ...ok, phone: "555" }).success, false);
  assert.equal(SaveContacts.safeParse([]).success, false);
  assert.equal(SaveContacts.safeParse(Array(6).fill(ok)).success, false);
});

test("long LinkedIn notes, buzzwords and duplicates are flagged", () => {
  const long = ContactInput.parse({ ...ok, message: "x".repeat(301) });
  assert.match(contactProblems([long])[0], /300/);
  const buzz = ContactInput.parse({ ...ok, message: "I am a passionate engineer." });
  assert.match(contactProblems([buzz])[0], /passionate/);
  assert.ok(contactProblems([ContactInput.parse(ok), ContactInput.parse(ok)]).some(p => p.includes("twice")));
});

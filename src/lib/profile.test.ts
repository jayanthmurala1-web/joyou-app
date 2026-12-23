import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, Profile, WORK_AUTH, levelsFor, normalizeWorkAuth } from "./profile.ts";

const ok = {
  name: "Alex", phone: "", city: "Hyderabad", region: "Telangana", country: "India", workAuth: WORK_AUTH[0], targetRoles: "SWE", level: "Mid (3-5 yrs)",
  workplaces: ["Remote"], relocate: false, minSalary: "", school: "", degree: "", graduation: "", gpa: "",
};

test("Profile accepts a valid onboarding from any country", () => {
  const r = Profile.safeParse(ok);
  assert.equal(r.success, true);
  assert.equal(r.data?.country, "India");
});

test("Profile rejects bad input and fields we must never collect", () => {
  assert.equal(Profile.safeParse({ ...ok, state: "Texas" }).success, false);
  assert.equal(Profile.safeParse({ ...ok, workplaces: [] }).success, false);
  assert.equal(Profile.safeParse({ ...ok, workAuth: "H-1B" }).success, false);
  assert.equal(Profile.safeParse({ ...ok, gender: "x" }).success, false);
});

test("work authorization is country-neutral, and values saved before that still load", () => {
  assert.ok(WORK_AUTH.every(w => !/\bUS\b/.test(w)), "no option names a country");
  assert.equal(Profile.safeParse(ok).data?.workAuth, WORK_AUTH[0]);
  assert.equal(Profile.safeParse({ ...ok, workAuth: "US citizen" }).data?.workAuth, WORK_AUTH[0], "old US citizen becomes citizen");
  assert.equal(Profile.safeParse({ ...ok, workAuth: "Green card holder" }).data?.workAuth, WORK_AUTH[1]);
  assert.equal(normalizeWorkAuth("Will need visa sponsorship"), "Will need visa sponsorship");
  assert.equal(normalizeWorkAuth(undefined), undefined);
});

test("levelsFor: a new graduate isn't shown senior jobs by default; an unknown level sees everything", () => {
  assert.deepEqual(levelsFor(LEVELS[0]), ["entry", "mid"]);
  assert.deepEqual(levelsFor(LEVELS[1]), ["mid", "senior"]);
  assert.equal(levelsFor(LEVELS[2]), undefined);
  assert.equal(levelsFor(undefined), undefined);
});

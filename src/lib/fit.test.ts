import { test } from "node:test";
import assert from "node:assert/strict";
import { fitCheck } from "./fit.ts";

const NOW = new Date("2026-11-14");
const me = { workAuth: "Will need visa sponsorship", level: "Entry level (0-2 yrs)", workplaces: ["Remote", "Hybrid"], relocate: true, city: "Austin", region: "TX", country: "USA", graduation: "2026-05" };
const job = { title: "Software Engineer", location: "Austin, TX", workplace: "Hybrid", experience_min_years: 0, sponsors_visa: true, description: "Build APIs." };
const v = (j: object, p: object = {}) => fitCheck({ ...me, ...p }, { ...job, ...j }, NOW);

test("a matching job is APPLY", () => assert.equal(v({}).verdict, "APPLY"));

test("sponsorship: stated no or text says no is SKIP; unknown is LOW-EFFORT", () => {
  assert.equal(v({ sponsors_visa: false }).verdict, "SKIP");
  assert.equal(v({ sponsors_visa: null, description: "We are unable to sponsor visas at this time." }).verdict, "SKIP");
  assert.equal(v({ sponsors_visa: null }).verdict, "LOW-EFFORT APPLY");
  assert.equal(v({ sponsors_visa: false }, { workAuth: "Authorized, no sponsorship needed" }).verdict, "APPLY");
});

test("citizenship or clearance required skips non-citizens only", () => {
  assert.equal(v({ description: "Security clearance required." }).verdict, "SKIP");
  assert.equal(v({ description: "Security clearance required." }, { workAuth: "Citizen of the country I'm applying in" }).verdict, "APPLY");
  assert.equal(v({ description: "Security clearance required." }, { workAuth: "US citizen" }).verdict, "APPLY", "old saved value still counts as citizen");
  assert.equal(v({ description: "Only Indian citizens may apply. Must be an Indian citizen." }).verdict, "SKIP", "India citizen-only roles");
  assert.equal(v({ description: "Must be an Indian citizen." }, { workAuth: "Citizen of the country I'm applying in" }).verdict, "APPLY");
});

test("years and senior titles", () => {
  assert.equal(v({ experience_min_years: 3 }).verdict, "LOW-EFFORT APPLY");
  assert.equal(v({ experience_min_years: 6 }).verdict, "SKIP");
  assert.equal(v({ title: "Senior Software Engineer" }).verdict, "SKIP");
  assert.equal(v({ title: "Senior Software Engineer" }, { level: "Senior (6+ yrs)" }).verdict, "APPLY");
});

test("graduation batch and enrollment lines", () => {
  assert.equal(v({ description: "Open to the class of 2027 only." }).verdict, "SKIP");
  assert.equal(v({ description: "Graduating between 2025 - 2027." }).verdict, "APPLY");
  assert.equal(v({ description: "For 2025 or 2026 graduates: graduation in 2025 or 2026." }).verdict, "APPLY");
  assert.equal(v({ description: "For students graduating in 2027 or later." }, { graduation: "2028-05" }).verdict, "APPLY");
  assert.equal(v({ description: "For students graduating in 2027 or later." }).verdict, "SKIP");
  assert.equal(v({ description: "Must be currently enrolled in a degree program." }).verdict, "SKIP");
  assert.equal(v({ description: "Must be currently enrolled in a degree program." }, { graduation: "2027-05" }).verdict, "APPLY");
});

test("workplace and location preferences only lower effort", () => {
  assert.equal(v({ workplace: "Onsite" }).verdict, "LOW-EFFORT APPLY");
  assert.equal(v({ location: "Seattle, WA" }, { relocate: false }).verdict, "LOW-EFFORT APPLY");
  assert.equal(v({ location: "Seattle, WA", workplace: "Remote" }, { relocate: false }).verdict, "APPLY");
  // Any country: a Hyderabad user is local for a Hyderabad job, not for Bengaluru.
  const hyd = { city: "Hyderabad", region: "Telangana", country: "India", relocate: false };
  assert.equal(v({ location: "Hyderabad, India" }, hyd).verdict, "APPLY");
  assert.equal(v({ location: "Bengaluru, Karnataka, India" }, hyd).verdict, "LOW-EFFORT APPLY");
});

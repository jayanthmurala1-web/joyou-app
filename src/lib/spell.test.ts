import { test } from "node:test";
import assert from "node:assert/strict";
import { typos } from "./spell.ts";

test("flags real typos only", async () => {
  assert.deepEqual(await typos("Designed a REST API and recieved feedback from teh team.", ""), ["recieved", "teh"]);
});

test("allows acronyms, camelCase tech names, possessives and words from facts or the job", async () => {
  const known = "taskflow-api built with Kubernetes at Acme. Job: Stripe uses Terraform.";
  assert.deepEqual(await typos("Shipped taskflow on Kubernetes for Acme's team, using SDKs, PostgreSQL, iOS, Terraform and Stripe.", known), []);
});

test("allows standard engineering words the dictionary lacks, still flags typos next to them", async () => {
  assert.deepEqual(await typos("Built backend microservices and a frontend dashbord for the codebase.", ""), ["dashbord"]);
});

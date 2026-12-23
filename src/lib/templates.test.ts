import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CUSTOM, TEMPLATES, isTemplateId, layoutFor, orderFor, parseCustom, templateById } from "./templates.ts";

test("every template shows each section exactly once", () => {
  const all = ["achievements", "education", "experience", "projects", "skills", "summary"];
  for (const t of TEMPLATES) assert.deepEqual([...t.order].sort(), all, t.id);
});

test("unknown template ids fall back safely", () => {
  assert.equal(templateById("nope").id, "classic");
  assert.equal(isTemplateId("newgrad"), true);
  assert.equal(isTemplateId("<script>"), false);
});

test("custom settings accept only safe, complete choices", () => {
  assert.deepEqual(parseCustom(DEFAULT_CUSTOM), DEFAULT_CUSTOM);
  const flipped = { ...DEFAULT_CUSTOM, order: [...DEFAULT_CUSTOM.order].reverse() };
  assert.deepEqual(parseCustom(flipped)?.order, flipped.order);
  assert.equal(parseCustom({ ...DEFAULT_CUSTOM, order: ["summary", "summary", "skills", "experience", "projects", "education"] }), null);
  assert.equal(parseCustom({ ...DEFAULT_CUSTOM, accent: "red;}body{display:none" }), null);
  assert.equal(parseCustom({ ...DEFAULT_CUSTOM, font: "Comic Sans" as never }), null);
  assert.equal(parseCustom({ ...DEFAULT_CUSTOM, heading: "url(evil)" as never }), null);
  assert.equal(parseCustom({ ...DEFAULT_CUSTOM, accent: "toString" as never }), null);
  assert.equal(parseCustom(null), null);
  assert.equal(orderFor("custom", flipped)[0], "achievements");
  assert.equal(orderFor("newgrad")[1], "education");
});

test("templates have visibly different designs", () => {
  const sig = new Set(TEMPLATES.map(t => `${t.design.header}/${t.design.heading}/${t.design.font}/${t.design.accent}`));
  assert.equal(sig.size, TEMPLATES.length, "no two templates share header, heading, font and colour");
});

test("user-defined sections: valid titles, each placed exactly once", () => {
  const withCerts = { ...DEFAULT_CUSTOM, extras: ["Certifications"], order: [...DEFAULT_CUSTOM.order, "extra:0" as const] };
  assert.deepEqual(parseCustom(withCerts)?.extras, ["Certifications"]);
  assert.equal(parseCustom({ ...withCerts, order: DEFAULT_CUSTOM.order }), null, "extra section missing from order");
  assert.equal(parseCustom({ ...withCerts, extras: ["<script>"] }), null, "unsafe title");
  assert.equal(parseCustom({ ...withCerts, extras: ["A", "a"], order: [...DEFAULT_CUSTOM.order, "extra:0", "extra:1"] }), null, "duplicate");
  assert.equal(parseCustom({ ...withCerts, extras: ["A", "B", "C", "D", "E"], order: [...DEFAULT_CUSTOM.order, "extra:0", "extra:1", "extra:2", "extra:3", "extra:4"] }), null, "too many");
  assert.deepEqual(layoutFor("custom", withCerts).extras, ["Certifications"]);
  assert.deepEqual(layoutFor("classic").extras, []);
});

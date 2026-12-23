import { test } from "node:test";
import assert from "node:assert/strict";
import { checkUrl, clickCategory, filledFields, hideSecrets, isConsentClick, isFinalClick, isSecretField } from "./browser-rules.ts";

test("final clicks (submit/apply/pay/delete) need send permission", () => {
  assert.equal(clickCategory({ tag: "button", type: "submit", text: "Save" }), "send");
  assert.equal(clickCategory({ tag: "button", type: "submit", text: "Next" }), "write");
  for (const t of ["Submit application", "Apply now", "Send", "Pay $10", "Delete account", "Sign up"]) assert.equal(clickCategory({ tag: "button", type: "button", text: t }), "send", t);
  for (const t of ["Next", "Upload resume", "Add another", "Show more"]) assert.equal(clickCategory({ tag: "button", type: "button", text: t }), "write", t);
});

test("unknown or non-English buttons fail closed to send", () => {
  for (const t of ["Weiter", "Envoyer", "Bewerben", "送信", "Continuar", "", "Applications"]) {
    assert.equal(clickCategory({ tag: "button", type: "button", text: t }), "send", t);
    assert.equal(clickCategory({ tag: "div", type: "button", text: t }), "send", t);
  }
  assert.equal(clickCategory({ tag: "a", type: "", text: "Karriere" }), "write");
  assert.equal(clickCategory({ tag: "input", type: "checkbox", text: "Ich stimme zu" }), "write");
  assert.equal(clickCategory({ tag: "a", type: "", text: "Delete account" }), "send");
});

test("AI can't type into password or card fields", () => {
  assert.ok(isSecretField({ type: "password", text: "" }));
  assert.ok(isSecretField({ type: "text", text: "Card number" }));
  assert.ok(isSecretField({ type: "text", text: "Enter verification code" }));
  assert.ok(!isSecretField({ type: "email", text: "Email address" }));
  assert.ok(!isSecretField({ type: "text", text: "LinkedIn profile URL" }));
});

test("only web pages open", () => {
  assert.equal(checkUrl("https://boards.greenhouse.io/x"), "https://boards.greenhouse.io/x");
  for (const bad of ["file:///etc/passwd", "javascript:alert(1)", "chrome://settings"]) assert.throws(() => checkUrl(bad));
});

test("secret fields never expose what's typed in them", () => {
  const els = [
    { ref: 1, tag: "input", type: "password", text: "Password", value: "hunter2" },
    { ref: 2, tag: "input", type: "text", text: "Card number", value: "4111111111111111" },
    { ref: 3, tag: "input", type: "email", text: "Email", value: "a@b.co" },
    { ref: 4, tag: "input", type: "text", text: "Phone" },
    { ref: 5, tag: "input", type: "password", text: "Confirm password", value: "" },
  ];
  // An empty secret field stays empty: "(hidden)" would wrongly suggest something was typed.
  assert.deepEqual(hideSecrets(els).map(e => e.value), ["(hidden)", "(hidden)", "a@b.co", undefined, ""]);
  assert.deepEqual(filledFields(els), [{ label: "Email", value: "a@b.co" }]);
});

test("filled-fields list: values, checked boxes and the uploaded file; not buttons or empty fields", () => {
  const els = [
    { ref: 1, tag: "input", type: "text", text: "First name", value: "Alex" },
    { ref: 2, tag: "input", type: "text", text: "Last name", value: "  " },
    { ref: 3, tag: "textarea", type: "textarea", text: "Why us?", value: "Because" },
    { ref: 4, tag: "input", type: "checkbox", text: "I agree", checked: true },
    { ref: 5, tag: "input", type: "checkbox", text: "Newsletter", checked: false },
    { ref: 6, tag: "input", type: "file", text: "Resume", value: "Resume.pdf" },
    { ref: 7, tag: "button", type: "submit", text: "Submit application", value: "x" },
    { ref: 8, tag: "select", type: "select-one", text: "Country", value: "United States" },
  ];
  assert.deepEqual(filledFields(els).map(f => `${f.label}=${f.value}`), ["First name=Alex", "Why us?=Because", "I agree=Yes", "Resume=Resume.pdf", "Country=United States"]);
});

test("application tabs: Submit/Apply/Pay clicks are blocked, Next/Upload are not", () => {
  for (const t of ["Submit application", "Apply now", "Send", "Pay $10", "Confirm"]) assert.ok(isFinalClick({ text: t }), t);
  for (const t of ["Next", "Upload resume", "Add another", "Save and continue", "Attach"]) assert.ok(!isFinalClick({ text: t }), t);
});

test("application tabs: agree/consent checkboxes are the user's to tick", () => {
  for (const t of ["I agree to the privacy policy", "I consent to data processing", "I certify the above is true", "Accept terms and conditions", "I acknowledge", "I authorize background check"]) assert.ok(isConsentClick({ type: "checkbox", text: t }), t);
  for (const t of ["Remote work", "Newsletter", "US citizen", "Python"]) assert.ok(!isConsentClick({ type: "checkbox", text: t }), t);
  assert.ok(!isConsentClick({ type: "text", text: "Agree" }), "only checkboxes");
});

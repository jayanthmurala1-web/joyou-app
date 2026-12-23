import { test } from "node:test";
import assert from "node:assert/strict";
import { READ_ONLY, allowed, categorize, composioHints, mcpHints, parsePerms } from "./tool-filter.ts";

const gm = (slug: string, tags: string[]) => categorize(slug, composioHints(tags));

test("real Gmail labels: sending is never mistaken for creating", () => {
  assert.equal(gm("GMAIL_FETCH_EMAILS", ["readOnlyHint"]), "read");
  assert.equal(gm("GMAIL_CREATE_EMAIL_DRAFT", ["createHint"]), "write");
  assert.equal(gm("GMAIL_SEND_EMAIL", ["createHint"]), "send", "Composio labels it create");
  assert.equal(gm("GMAIL_REPLY_TO_THREAD", ["createHint"]), "send");
  assert.equal(gm("GMAIL_FORWARD_MESSAGE", ["createHint"]), "send");
  assert.equal(gm("GMAIL_SEND_DRAFT", ["destructiveHint", "updateHint"]), "send");
  assert.equal(gm("GMAIL_DELETE_MESSAGE", ["destructiveHint"]), "delete");
  assert.equal(gm("GMAIL_MOVE_TO_TRASH", ["updateHint"]), "delete");
  assert.equal(gm("GOOGLECALENDAR_CREATE_EVENT", ["createHint"]), "write");
  assert.equal(gm("GMAIL_LIST_MESSAGES", ["readOnlyHint"]), "read");
  assert.equal(gm("GMAIL_ADD_LABEL_TO_EMAIL", ["updateHint"]), "write");
});

test("custom MCP tools: labels first, names for unlabelled tools", () => {
  assert.equal(categorize("read_wiki_contents", mcpHints(undefined)), "read");
  assert.equal(categorize("send_message", mcpHints(undefined)), "send");
  assert.equal(categorize("create_issue", mcpHints(undefined)), "write");
  assert.equal(categorize("delete_repo", mcpHints(undefined)), "delete");
  assert.equal(categorize("get_and_delete", mcpHints(undefined)), "delete", "read verb but deletes");
  assert.equal(categorize("anything", mcpHints({ readOnlyHint: true })), "read");
  assert.equal(categorize("list_items", mcpHints({ readOnlyHint: false })), "write", "server says it isn't read-only");
});

test("default permissions allow reading only", () => {
  for (const c of ["write", "send", "delete"] as const) assert.equal(allowed(c, READ_ONLY), false);
  assert.equal(allowed("read", READ_ONLY), true);
  assert.equal(allowed("send", { write: true, send: true, delete: false }), true);
});

test("parsePerms rejects anything but three booleans", () => {
  assert.deepEqual(parsePerms({ write: true, send: false, delete: false }), { write: true, send: false, delete: false });
  assert.equal(parsePerms({ write: "yes", send: false, delete: false }), null);
  assert.equal(parsePerms({ write: true }), null);
  assert.equal(parsePerms(null), null);
});

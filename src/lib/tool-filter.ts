// Tool permissions. Every outside tool (Composio app or custom MCP server) is sorted into one category,
// and the user decides per app which categories their AI may use. Default: read only.
//
// "send" is detected by name, not by the server's labels: Composio labels GMAIL_SEND_EMAIL "create",
// the same as GMAIL_CREATE_EMAIL_DRAFT, so labels alone would let "create drafts" also send email.
// Labels can lie, so this limits accidents; it doesn't make a hostile server safe.

export type Category = "read" | "write" | "send" | "delete";
export type Perms = { write: boolean; send: boolean; delete: boolean };
export const READ_ONLY: Perms = { write: false, send: false, delete: false };

// Verbs that reach other people. Not nouns like "email" or "message" (GMAIL_CREATE_EMAIL_DRAFT, GMAIL_DELETE_MESSAGE).
const SEND_WORD = /(^|[_-])(send|reply|forward|post|publish|share|invite|notify|tweet|comment|dm|broadcast)($|[_-])/i;
const READ_VERB = /^(get|list|read|search|fetch|query|find|lookup|describe|view|show|ask|count|check)[_-]/i;
const DELETE_WORD = /(^|[_-])(delete|remove|trash|purge|destroy|erase|clear)($|[_-])/i;

export type ToolHints = { readOnly?: boolean; create?: boolean; update?: boolean; destructive?: boolean };

export function categorize(name: string, h: ToolHints): Category {
  if (h.readOnly === true) return "read";
  // Unlabelled tools: a clearly read-only name is read (many servers skip labels); anything else is treated as write.
  const unlabelled = h.readOnly === undefined && h.create === undefined && h.update === undefined && h.destructive === undefined;
  if (unlabelled && READ_VERB.test(name) && !SEND_WORD.test(name) && !DELETE_WORD.test(name)) return "read";
  if (SEND_WORD.test(name)) return "send";
  if (h.destructive || DELETE_WORD.test(name)) return "delete";
  return "write";
}

export const allowed = (c: Category, p: Perms) => c === "read" || p[c];

/** Composio tags -> hints. */
export const composioHints = (tags: string[] = []): ToolHints => ({
  readOnly: tags.includes("readOnlyHint") || undefined, create: tags.includes("createHint") || undefined,
  update: tags.includes("updateHint") || undefined, destructive: tags.includes("destructiveHint") || undefined,
});

/** MCP tool annotations -> hints. */
export const mcpHints = (a?: { readOnlyHint?: boolean; destructiveHint?: boolean }): ToolHints => ({
  readOnly: a?.readOnlyHint, destructive: a?.destructiveHint,
});

/** Validates untrusted permission settings. */
export function parsePerms(x: unknown): Perms | null {
  const p = x as Partial<Perms> | null;
  if (!p || [p.write, p.send, p.delete].some(v => typeof v !== "boolean")) return null;
  return { write: p.write!, send: p.send!, delete: p.delete! };
}

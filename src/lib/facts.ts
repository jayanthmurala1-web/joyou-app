import { z } from "zod";

export const KINDS = ["experience", "project", "skill", "education", "achievement", "post"] as const;

export const NewFact = z.object({ text: z.string().trim().min(1).max(500), kind: z.enum(KINDS) }).strict();
// private: hidden from every AI (MCP and in-app); only the user sees it.
export const FactPatch = z.object({ text: z.string().trim().min(1).max(500).optional(), kind: z.enum(KINDS).optional(), private: z.boolean().optional() })
  .strict().refine(p => p.text !== undefined || p.kind !== undefined || p.private !== undefined, "Nothing to update");

// Shape sent to the browser: string id, no userId.
export const toClient = (f: { _id: { toString(): string }; text: string; kind: string; source: unknown; editedByUser: boolean; private?: boolean }) =>
  ({ id: f._id.toString(), text: f.text, kind: f.kind, source: f.source, editedByUser: f.editedByUser, private: !!f.private });

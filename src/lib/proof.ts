import type { ObjectId } from "mongodb";
import { db } from "./db";

// Save live-read account data as a citable fact (the "proof" for resume bullets). Keeps text the user edited by hand.
// detail: the full source read live (README, docs, stack), refreshed on every read; the truth check reads it, the UI doesn't.
// links: the project's own URLs (repo, live site), shown on the resume.
export async function upsertProof(userId: ObjectId, kind: string, type: string, ref: string, text: string, extra: { detail?: string; links?: string[] } = {}) {
  const now = new Date();
  const row = await (await db()).collection("facts").findOneAndUpdate(
    { userId, "source.type": type, "source.ref": ref },
    // $literal: fetched text can start with "$", which a pipeline would otherwise read as a field path.
    [{ $set: {
      userId, kind, source: { type, ref, readAt: now },
      text: { $cond: [{ $eq: ["$editedByUser", true] }, "$text", { $literal: text.slice(0, 500) }] },
      ...(extra.detail !== undefined && { detail: { $literal: extra.detail.slice(0, 12_000) } }),
      ...(extra.links && { links: { $literal: extra.links.slice(0, 2) } }),
      editedByUser: { $ifNull: ["$editedByUser", false] }, createdAt: { $ifNull: ["$createdAt", now] }, updatedAt: now,
    } }],
    { upsert: true, returnDocument: "after" },
  );
  return row!._id.toString();
}

import type { ObjectId } from "mongodb";
import { cvFacts, type CvT } from "./cv";
import { db } from "./db";

/** Save the CV and make its facts match it exactly: one fact per entry, updated in place, removed with the entry. */
export async function saveCv(userId: ObjectId, cv: CvT) {
  const d = await db();
  const now = new Date();
  const facts = cvFacts(cv);
  await d.collection("users").updateOne({ _id: userId }, { $set: { cv, updatedAt: now } });
  if (facts.length) await d.collection("facts").bulkWrite(facts.map(f => ({
    updateOne: {
      filter: { userId, "source.type": "cv", "source.ref": f.ref },
      // The user typed these, so they count as user-edited (re-imports never overwrite them).
      update: { $set: { kind: f.kind, text: f.text, detail: f.detail, links: f.links, editedByUser: true, updatedAt: now },
        $setOnInsert: { userId, source: { type: "cv", ref: f.ref }, createdAt: now } },
      upsert: true,
    },
  })));
  await d.collection("facts").deleteMany({ userId, "source.type": "cv", "source.ref": { $nin: facts.map(f => f.ref) } });
}

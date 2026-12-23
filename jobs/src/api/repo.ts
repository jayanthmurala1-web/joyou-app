import { getDb } from "../shared/db.ts";
import type { JobDoc, Repo } from "./app.ts";

export const mongoRepo: Repo = {
  async list(filter, { limit, skip, full }) {
    const jobs = (await getDb()).collection<JobDoc>("jobs");
    return jobs.find(filter as never, full ? {} : { projection: { description: 0 } }).sort({ posted_date: -1, _id: -1 }).skip(skip).limit(limit).toArray() as Promise<JobDoc[]>;
  },
  async count(filter) { return (await getDb()).collection("jobs").countDocuments(filter as never); },
  async get(id) {
    return (await (await getDb()).collection<JobDoc>("jobs").findOne({ _id: id as never })) as JobDoc | null;
  },
  async health() {
    const d = await getDb();
    const [lastRun, open] = await Promise.all([
      d.collection("runs").find({}, { projection: { _id: 0 } }).sort({ at: -1 }).limit(1).next(),
      d.collection("jobs").countDocuments({ open: true }),
    ]);
    return { lastRun: lastRun as { at: Date } | null, open };
  },
};

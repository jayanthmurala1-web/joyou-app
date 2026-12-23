import { MongoClient, type Db } from "mongodb";

// One client per process (reused across serverless invocations). A failed connect is forgotten so the next request retries.
const g = globalThis as unknown as { _jobsMongo?: Promise<MongoClient> };

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  g._jobsMongo ??= new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 }).connect().catch(e => { g._jobsMongo = undefined; throw e; });
  return (await g._jobsMongo).db(process.env.MONGODB_DB || "joyou_jobs");
}

export const closeDb = async () => { const c = await g._jobsMongo; g._jobsMongo = undefined; await c?.close(); };

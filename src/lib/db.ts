import { MongoClient, type Db } from "mongodb";
import { env } from "./env";

const uri = env.MONGODB_URI;

// Reuse one client (and one index setup) across hot reloads and serverless invocations.
const g = globalThis as unknown as { _mongo?: Promise<MongoClient>; _indexes?: Promise<unknown> };
// A failed connect is forgotten so the next request retries, instead of this instance failing until it's recycled.
const connect = () => (g._mongo ??= new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 }).connect()
  .catch(e => { g._mongo = undefined; g._indexes = undefined; throw e; }));

export async function db(): Promise<Db> {
  const d = (await connect()).db(process.env.MONGODB_DB ?? "joyou");
  g._indexes ??= Promise.all([
    // One Joyou user per Clerk login.
    d.collection("users").createIndex({ clerkId: 1 }, { unique: true }),
    d.collection("connections").createIndex({ userId: 1, provider: 1 }, { unique: true }),
    d.collection("facts").createIndex({ userId: 1, kind: 1 }),
    // Re-importing GitHub updates the same fact instead of duplicating it.
    d.collection("facts").createIndex({ userId: 1, "source.type": 1, "source.ref": 1 },
      { unique: true, partialFilterExpression: { "source.type": "github" } }),
    // Expired OAuth codes and tokens delete themselves.
    d.collection("oauth_codes").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    d.collection("oauth_tokens").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    d.collection("oauth_tokens").createIndex({ userId: 1, clientId: 1 }),
    // AI app registrations nobody uses delete themselves (rows without expiresAt are kept).
    d.collection("oauth_clients").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    d.collection("resumes").createIndex({ userId: 1, jobId: 1 }, { unique: true }),
    d.collection("contacts").createIndex({ userId: 1, jobId: 1 }, { unique: true }),
    d.collection("applications").createIndex({ userId: 1, jobId: 1 }, { unique: true }),
    d.collection("activity").createIndex({ userId: 1, at: -1 }),
    // Activity log is kept 90 days.
    d.collection("activity").createIndex({ at: 1 }, { expireAfterSeconds: 90 * 24 * 3600 }),
    // One browser per user; the unique index also blocks double-start races.
    d.collection("browser_sessions").createIndex({ userId: 1 }, { unique: true }),
    d.collection("mcp_servers").createIndex({ userId: 1 }),
    d.collection("mcp_servers").createIndex({ state: 1 }, { sparse: true }),
    d.collection("rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
  await g._indexes.catch(e => { g._indexes = undefined; throw e; });
  return d;
}

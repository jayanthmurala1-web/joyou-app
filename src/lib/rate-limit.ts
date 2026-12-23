import { db } from "./db";

// Fixed-window counter in Mongo (TTL index cleans old windows). Returns false once `max` is exceeded.
// shortcut: one Mongo round-trip per check; move to Redis/Upstash if traffic makes this hot.
export async function rateLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  const win = Math.floor(Date.now() / windowMs);
  const row = await (await db()).collection("rate_limits").findOneAndUpdate(
    { _id: `${key}:${win}` as never },
    { $inc: { n: 1 }, $setOnInsert: { expiresAt: new Date((win + 1) * windowMs) } },
    { upsert: true, returnDocument: "after" },
  );
  return (row?.n ?? 1) <= max;
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

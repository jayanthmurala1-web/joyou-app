import { db } from "@/lib/db";
import { NewFact, toClient } from "@/lib/facts";
import { currentUserId, unauthorized } from "@/lib/session";

const MAX_FACTS = 1000;

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const facts = await (await db()).collection("facts").find({ userId }).sort({ kind: 1, createdAt: 1 }).toArray();
  return Response.json(facts.map(f => toClient(f as never)));
}

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = NewFact.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const facts = (await db()).collection("facts");
  // Cap per user: every resume and AI call loads all facts, so an unbounded list slows everything down.
  if ((await facts.countDocuments({ userId })) >= MAX_FACTS) return Response.json({ error: `You can keep up to ${MAX_FACTS} facts. Delete some you no longer need.` }, { status: 400 });
  const now = new Date();
  const doc = { userId, ...parsed.data, source: { type: "manual", ref: null }, editedByUser: true, createdAt: now, updatedAt: now };
  const { insertedId } = await facts.insertOne(doc);
  return Response.json(toClient({ _id: insertedId, ...doc }), { status: 201 });
}

import { db } from "@/lib/db";
import { currentUserId, unauthorized } from "@/lib/session";

// "Automate it in your AI": when did the user's AI last visit, and did they set up a daily run?
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const u = await (await db()).collection("users").findOne({ _id: userId }, { projection: { lastAiVisitAt: 1, dailyAiRun: 1 } });
  return Response.json({ lastAiVisitAt: u?.lastAiVisitAt ?? null, dailyAiRun: !!u?.dailyAiRun });
}

export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const on = (await req.json().catch(() => null))?.dailyAiRun;
  if (typeof on !== "boolean") return Response.json({ error: "dailyAiRun must be true or false" }, { status: 400 });
  await (await db()).collection("users").updateOne({ _id: userId }, { $set: { dailyAiRun: on } });
  return new Response(null, { status: 204 });
}

import { z } from "zod";
import { finishTab } from "@/lib/browser";
import { currentUserId, unauthorized } from "@/lib/session";

const Body = z.object({ action: z.enum(["submitted", "discard"]) }).strict();

// The user is done with an application tab. "submitted" marks the job Applied in the tracker; both close the tab.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request." }, { status: 400 });
  return (await finishTab(userId, (await ctx.params).id, parsed.data.action))
    ? new Response(null, { status: 204 }) : Response.json({ error: "That tab is already gone." }, { status: 404 });
}

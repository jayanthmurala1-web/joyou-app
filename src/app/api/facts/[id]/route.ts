import { ObjectId } from "mongodb";
import { db } from "@/lib/db";
import { FactPatch, toClient } from "@/lib/facts";
import { currentUserId, unauthorized } from "@/lib/session";

const notFound = () => Response.json({ error: "Fact not found" }, { status: 404 });

export async function PATCH(req: Request, ctx: RouteContext<"/api/facts/[id]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) return notFound();
  const parsed = FactPatch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });

  // userId in the filter: a user can only ever touch their own facts.
  const fact = await (await db()).collection("facts").findOneAndUpdate(
    { _id: new ObjectId(id), userId },
    { $set: { ...parsed.data, ...(parsed.data.text || parsed.data.kind ? { editedByUser: true } : {}), updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return fact ? Response.json(toClient(fact as never)) : notFound();
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/facts/[id]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) return notFound();
  const { deletedCount } = await (await db()).collection("facts").deleteOne({ _id: new ObjectId(id), userId });
  return deletedCount ? new Response(null, { status: 204 }) : notFound();
}

import { db } from "@/lib/db";
import { currentUserId, unauthorized } from "@/lib/session";
import { isTemplateId, parseCustom } from "@/lib/templates";

// Save the user's resume template. Every resume (new and already saved) renders with it.
export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const body = await req.json().catch(() => null);
  const templateId = body?.templateId;
  if (!isTemplateId(templateId)) return Response.json({ error: "Unknown template" }, { status: 400 });
  const custom = templateId === "custom" ? parseCustom(body?.custom) : undefined;
  if (custom === null) return Response.json({ error: "Invalid custom settings" }, { status: 400 });
  await (await db()).collection("users").updateOne({ _id: userId }, { $set: { templateId, ...(custom && { customTemplate: custom }) } });
  return new Response(null, { status: 204 });
}

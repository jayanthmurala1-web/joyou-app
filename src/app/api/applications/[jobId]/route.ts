import { AppUpdate, setStatus } from "@/lib/applications";
import { currentUserId, unauthorized } from "@/lib/session";
import { jobIdParam } from "@/lib/resumes";

export async function PUT(req: Request, ctx: RouteContext<"/api/applications/[jobId]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = AppUpdate.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Pick a valid status (note up to 500 characters)." }, { status: 400 });
  return (await setStatus(userId, jobIdParam((await ctx.params).jobId), parsed.data))
    ? new Response(null, { status: 204 }) : Response.json({ error: "That job isn't on your shortlist." }, { status: 404 });
}

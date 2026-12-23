import { toLatex } from "@/lib/latex";
import { jobIdParam, resumeForJob } from "@/lib/resumes";
import { currentUserId, unauthorized } from "@/lib/session";

// Download the resume as a .tex file (open in Overleaf or any LaTeX editor).
export async function GET(_req: Request, ctx: RouteContext<"/api/resumes/[jobId]/latex">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const { resume, job } = await resumeForJob(userId, jobIdParam((await ctx.params).jobId));
  if (!resume || !job) return Response.json({ error: "Resume not found" }, { status: 404 });
  const file = `resume-${job.company}-${job.title}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80);
  return new Response(toLatex(resume), {
    headers: { "content-type": "application/x-tex; charset=utf-8", "content-disposition": `attachment; filename="${file}.tex"` },
  });
}

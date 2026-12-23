import { sampleResume } from "@/lib/sample-resume";
import { latestResumeAndTemplate } from "@/lib/resumes";
import { currentUserId } from "@/lib/session";
import Chooser from "./Chooser";

export const metadata = { title: "Resume template" };

export default async function Templates() {
  const { resume, templateId, custom } = await latestResumeAndTemplate((await currentUserId())!);
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pine via-moss to-night p-6 ring-1 ring-paper/[0.06] md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-lime/10 blur-3xl" />
        <h1 className="relative flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-4xl">Resume template <span aria-hidden className="text-lime">✦</span></h1>
        <p className="relative mt-1 max-w-2xl text-sage">Every template is one column with standard headings, so ATS systems can read it. Your choice applies to all your resumes.</p>
        <p className="relative mt-3 inline-block rounded-full bg-night/40 px-3 py-1 text-xs text-sage ring-1 ring-paper/[0.06]">{resume ? "Previews show your latest resume" : "Previews show a sample until your AI saves your first resume"}</p>
      </section>
      <Chooser resume={resume ?? sampleResume} initial={templateId} initialCustom={custom} />
    </div>
  );
}

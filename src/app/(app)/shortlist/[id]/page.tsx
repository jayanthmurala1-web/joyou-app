import Link from "next/link";
import MissingSkills from "@/components/MissingSkills";
import { notFound } from "next/navigation";
import AtsPanel from "@/components/AtsPanel";
import PrintButton from "@/components/PrintButton";
import PageCheck from "@/components/PageCheck";
import FitResume from "@/components/FitResume";
import { visa, years } from "@/components/jobBits";
import { Card, btnGhost } from "@/components/ui";
import { atsCheck } from "@/lib/ats";
import { contactsFor, jobIdParam, resumeForJob } from "@/lib/resumes";
import StatusPicker from "@/components/StatusPicker";
import { trackerFor } from "@/lib/applications";
import CopyButton from "@/components/CopyButton";
import OverleafButtons from "@/components/OverleafButtons";
import { toLatex } from "@/lib/latex";
import { currentUserId } from "@/lib/session";

// Same company tile colors as /jobs and /shortlist.
const TILES = ["bg-fern", "bg-pine", "bg-[#5b4a1f]", "bg-[#2d4a5b]", "bg-[#4a2d5b]"];
const tile = (s: string) => TILES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TILES.length];
const pill = "rounded-full px-2.5 py-0.5 text-xs font-medium";

export default async function JobDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = jobIdParam((await params).id);
  const userId = (await currentUserId())!;
  const [{ job, resume }, people, tracked] = await Promise.all([resumeForJob(userId, id), contactsFor(userId, id), trackerFor(userId)]);
  const app = tracked.find(t => t.jobId === id);
  if (!job || !resume) notFound();
  const contactPrompt = `Use Joyou's playbook to find people to contact about ${job.title} at ${job.company}.`;

  return (
    <div className="space-y-8">
      {/* Hero: who/what, match score, main actions */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pine via-moss to-night p-6 ring-1 ring-paper/[0.06] md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-lime/10 blur-3xl" />
        <Link href="/shortlist" className="relative text-sm text-sage hover:text-lime">← Shortlist</Link>
        <div className="relative mt-4 flex flex-wrap items-start justify-between gap-6">
          <div className="flex min-w-0 items-start gap-4">
            <span aria-hidden className={`grid size-14 shrink-0 place-items-center rounded-2xl font-display text-2xl font-bold text-paper ${tile(job.company)}`}>{job.company.charAt(0).toUpperCase()}</span>
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">{job.title}</h1>
              <p className="mt-1 text-sage">{job.company} · {job.location}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className={`${pill} bg-fern/25 text-lime`}>✓ Open</span>
                {job.workplace && <span className={`${pill} bg-[#5b4a1f]/60 text-[#f5ddb0]`}>{job.workplace}</span>}
                {job.employment_type && <span className={`${pill} bg-paper/[0.08] text-paper/85`}>{job.employment_type}</span>}
                <span className={`${pill} bg-[#4a2d5b]/60 text-[#e2c8f5]`}>{years(job)}</span>
                {visa(job)}
                {job.salary && <span className={`${pill} bg-paper/[0.08] font-semibold text-paper`}>{job.salary}</span>}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-5xl font-bold text-lime">{atsCheck(resume, job.description).score}%</div>
            <div className="text-xs text-sage">keyword match</div>
          </div>
        </div>
        <div className="relative mt-6 flex flex-wrap gap-2">
          <a href={job.job_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-full bg-lime px-5 py-2 text-sm font-semibold text-night hover:bg-[#d6fa66]">Apply on company site ↗</a>
          <PrintButton className={btnGhost} />
          <Link href={`/resume/${encodeURIComponent(job.id)}`} className={btnGhost}>Edit resume</Link>
          <OverleafButtons tex={toLatex(resume)} downloadHref={`/api/resumes/${encodeURIComponent(job.id)}/latex`} className={btnGhost} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <MissingSkills jobId={job.id} missing={atsCheck(resume, job.description).missing} />
          <section>
            <h2 className="mb-3 font-display text-xl font-bold">Your tailored resume</h2>
            <PageCheck target="resume-print" />
            <div id="resume-print" className="mt-3 overflow-hidden rounded-2xl ring-1 ring-paper/[0.08]"><FitResume resume={resume} max={0.75} /></div>
          </section>

          <section>
            <h2 className="mb-3 flex items-baseline gap-2 font-display text-xl font-bold">People to contact {people.length > 0 && <span className="text-sm font-normal text-sage">{people.length}</span>}</h2>
            {people.length === 0 ? (
              <Card>
                <p className="text-sm text-sage">None yet. Ask your AI:</p>
                <p className="mt-2 rounded-xl bg-night/60 p-3 text-sm">&quot;{contactPrompt}&quot;</p>
                <CopyButton text={contactPrompt} label="Copy to my AI" className="mt-3 rounded-full bg-lime px-4 py-1.5 text-sm font-semibold text-night hover:bg-[#d6fa66]" />
              </Card>
            ) : (
              <ul className="space-y-3">
                {people.map(p => (
                  <li key={p.name} className="rounded-2xl bg-moss/80 p-4 ring-1 ring-paper/[0.06]">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p><b>{p.name}</b> <span className="text-sage">· {p.title}</span></p>
                        <p className="mt-0.5 text-xs text-sage/80">{p.why} <span className={`${pill} ml-1 bg-paper/[0.08] text-paper/80`}>{p.source}</span></p>
                      </div>
                      {p.profile_url && <a href={p.profile_url} target="_blank" rel="noopener noreferrer nofollow" className="text-sm text-lime hover:underline">Profile ↗</a>}
                    </div>
                    <p className="mt-3 whitespace-pre-line rounded-xl bg-night/60 p-3 text-sm text-paper/90">{p.message}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <CopyButton text={p.message} className={btnGhost} />
                      <span className="text-xs text-sage/80">Send it yourself on {p.channel === "linkedin" ? "LinkedIn" : "email"}. Joyou never sends messages for you.</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <Card><h3 className="mb-2 font-semibold">Application status</h3><StatusPicker jobId={job.id} initial={app?.status ?? "Saved"} initialNote={app?.note} /></Card>
          {resume.matchReasons?.length > 0 && (
            <Card>
              <h3 className="font-semibold">Why it matched</h3>
              <ul className="mt-2 space-y-1 text-sm text-paper/80">{resume.matchReasons.map(w => <li key={w} className="flex gap-2"><span aria-hidden className="text-lime">✓</span>{w}</li>)}</ul>
            </Card>
          )}
          <AtsPanel resume={resume} jd={job.description} />
          {/* Long text: collapsed so it doesn't push the sidebar off-screen. */}
          <Card>
            <details>
              <summary className="cursor-pointer font-semibold marker:text-lime">Job description</summary>
              <p className="mt-3 max-h-[60vh] overflow-y-auto whitespace-pre-line text-sm text-paper/80">{job.description}</p>
            </details>
          </Card>
        </aside>
      </div>
    </div>
  );
}

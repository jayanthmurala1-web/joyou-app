import Link from "next/link";
import CopyButton from "@/components/CopyButton";
import { atsCheck } from "@/lib/ats";
import { contactCounts, shortlistFor } from "@/lib/resumes";
import { currentUserId } from "@/lib/session";

const PROMPT = "Use Joyou's playbook: find my best open jobs, save a resume for the top 3, and find people to contact at each.";
// Same company tile colors as /jobs.
const TILES = ["bg-fern", "bg-pine", "bg-[#5b4a1f]", "bg-[#2d4a5b]", "bg-[#4a2d5b]"];
const tile = (s: string) => TILES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TILES.length];

export const metadata = { title: "Shortlist" };

export default async function Shortlist() {
  const userId = (await currentUserId())!;
  const [items, counts] = await Promise.all([shortlistFor(userId), contactCounts(userId)]);
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pine via-moss to-night p-6 ring-1 ring-paper/[0.06] md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-lime/10 blur-3xl" />
        <h1 className="relative flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-4xl">Your shortlist <span aria-hidden className="text-lime">✦</span></h1>
        <p className="relative mt-1 text-sage">Jobs your AI picked for you, each with a tailored resume.</p>
        {items.length > 0 && <p className="relative mt-4 inline-block rounded-full bg-lime px-3 py-1 text-sm font-semibold text-night">{items.length} {items.length === 1 ? "job" : "jobs"} ready</p>}
      </section>

      {!items.length && (
        <section className="rounded-2xl bg-moss/80 p-6 ring-1 ring-paper/[0.06]">
          <p className="text-sage">Nothing here yet. Connect your AI on the <Link href="/connect" className="text-lime hover:underline">Connections</Link> page, then ask it:</p>
          <p className="mt-3 rounded-xl bg-night/60 p-4 text-sm text-paper">&quot;{PROMPT}&quot;</p>
          <CopyButton text={PROMPT} label="Copy to my AI" className="mt-3 rounded-full bg-lime px-4 py-1.5 text-sm font-semibold text-night hover:bg-lime/90" />
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {items.map(({ resume, job }) => {
          const people = counts.get(job.id);
          const ats = atsCheck(resume, job.description);
          return (
            <article key={job.id} className="flex flex-col rounded-2xl bg-moss/80 p-5 ring-1 ring-paper/[0.06] transition hover:ring-lime/30">
              <div className="flex items-start gap-3">
                <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl font-display text-lg font-bold text-paper ${tile(job.company)}`}>{job.company.charAt(0).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <h3 title={job.title} className="line-clamp-2 font-semibold leading-snug">{job.title}</h3>
                  <p title={`${job.company} · ${job.location}`} className="truncate text-xs text-sage">{job.company} · {job.location}</p>
                  {job.workplace && <span className="mt-2 inline-block rounded-full bg-[#5b4a1f]/60 px-2 py-0.5 text-[11px] font-medium text-[#f5ddb0]">{job.workplace}</span>}
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-display text-3xl font-bold text-lime">{ats.score}%</div>
                  <div className="text-[11px] text-sage/80">keyword match</div>
                  {ats.missing.length > 0 && <div className="text-[11px] text-[#f5ddb0]">{ats.missing.length} missing</div>}
                </div>
              </div>
              {resume.matchReasons?.length > 0 && (
                <ul className="mt-4 space-y-1 text-sm text-paper/80">
                  {resume.matchReasons.slice(0, 3).map(w => <li key={w} className="flex gap-2"><span aria-hidden className="text-lime">✓</span><span className="line-clamp-1" title={w}>{w}</span></li>)}
                </ul>
              )}
              <div className="mt-auto pt-4" />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper/[0.07] pt-4 text-xs">
                <span className="flex flex-wrap gap-1.5 font-medium">
                  <span className="rounded-full bg-fern/25 px-2 py-0.5 text-lime">Resume ready</span>
                  {people ? <span className="rounded-full bg-[#2d4a5b]/70 px-2 py-0.5 text-[#bfe3f5]">{people} {people === 1 ? "person" : "people"} to contact</span> : null}
                </span>
                <Link href={`/shortlist/${job.id}`} className="rounded-full bg-lime px-4 py-1.5 text-sm font-semibold text-night transition hover:bg-lime/90">Open →</Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

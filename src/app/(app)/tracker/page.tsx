import Link from "next/link";
import Board from "./Board";
import { STATUSES, trackerFor } from "@/lib/applications";
import { currentUserId } from "@/lib/session";

// One accent per stage: dot color + count color.
const TONE: Record<(typeof STATUSES)[number], string> = {
  Saved: "bg-sage", Applied: "bg-[#bfe3f5]", Interview: "bg-[#f5ddb0]", Offer: "bg-lime", Rejected: "bg-red-300",
};

export const metadata = { title: "Tracker" };

export default async function Tracker() {
  const jobs = await trackerFor((await currentUserId())!);
  const count = (s: string) => jobs.filter(j => j.status === s).length;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pine via-moss to-night p-6 ring-1 ring-paper/[0.06] md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-lime/10 blur-3xl" />
        <h1 className="relative flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-4xl">Application tracker <span aria-hidden className="text-lime">✦</span></h1>
        <p className="relative mt-1 text-sage">Every job on your shortlist, by status. Change it here, on the job page, or let your AI update it from your email.</p>
        {jobs.length > 0 && (
          <dl className="relative mt-6 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {STATUSES.map(s => (
              <div key={s} className="rounded-2xl bg-night/40 px-4 py-3 ring-1 ring-paper/[0.06]">
                <dt className="flex items-center gap-2 text-xs text-sage"><span aria-hidden className={`size-2 rounded-full ${TONE[s]}`} />{s}</dt>
                <dd className="mt-1 font-display text-2xl font-bold">{count(s)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {!jobs.length && (
        <section className="rounded-2xl bg-moss/80 p-6 ring-1 ring-paper/[0.06]">
          <p className="text-sage">Nothing to track yet. Jobs appear here when your AI saves a resume for them.</p>
          <Link href="/jobs" className="mt-4 inline-flex rounded-full bg-lime px-4 py-1.5 text-sm font-semibold text-night hover:bg-[#d6fa66]">Browse jobs →</Link>
        </section>
      )}

      {jobs.length > 0 && <Board key={jobs.map(j => j.jobId + j.status).join()} initial={jobs} />}
    </div>
  );
}

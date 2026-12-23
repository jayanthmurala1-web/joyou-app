"use client";
import { useEffect, useState } from "react";
import { dayKey, streakStats } from "@/lib/streak";

const WEEKS = 12;

// Runs in the browser so "today" is the user's own day, not the server's.
export default function Streak({ times }: { times: string[] }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  if (!now) return <div className="h-56 rounded-2xl bg-moss" />;

  const s = streakStats(times, now);
  const counts = new Map<string, number>();
  for (const t of times) { const k = dayKey(new Date(t)); counts.set(k, (counts.get(k) ?? 0) + 1); }
  // Grid ends on this week's Saturday; columns are weeks, rows are Sun..Sat.
  const end = new Date(now); end.setDate(end.getDate() + (6 - end.getDay()));
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => { const d = new Date(end); d.setDate(end.getDate() - (WEEKS * 7 - 1 - i)); return d; });
  const tone = (n: number) => n === 0 ? "bg-paper/[0.05]" : n === 1 ? "bg-fern/60" : n < 4 ? "bg-fern" : "bg-lime";

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
      <div className="relative overflow-hidden rounded-2xl border border-paper/[0.07] bg-gradient-to-br from-pine to-moss p-6">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-lime/10 blur-2xl" />
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-sage">Your streak</p>
        <p className="mt-2 flex items-baseline gap-2 font-display font-bold">
          <span className="text-7xl text-lime">{s.current}</span><span className="text-2xl">day{s.current === 1 ? "" : "s"}</span>
        </p>
        <p className="mt-2 text-sm text-sage">
          {s.today ? "Done for today. See you tomorrow!" : s.current ? "Save a resume or update one application today to keep it going." : "Save a resume or update an application to start your streak."}
        </p>
        <p className="mt-4 font-mono text-xs text-sage/70">Best: {s.best} day{s.best === 1 ? "" : "s"}</p>
      </div>
      <div className="rounded-2xl border border-paper/[0.07] bg-moss p-6">
        <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.2em] text-sage">Last {WEEKS} weeks</p>
        <div className="grid grid-flow-col grid-rows-7 gap-1" role="img" aria-label={`Activity over the last ${WEEKS} weeks`}>
          {cells.map(d => {
            const n = counts.get(dayKey(d)) ?? 0, future = d > now;
            return <span key={d.getTime()} title={`${d.toDateString()}: ${n} action${n === 1 ? "" : "s"}`} className={`size-3.5 rounded-[4px] ${future ? "opacity-0" : tone(n)} ${dayKey(d) === dayKey(now) ? "ring-1 ring-lime/70" : ""}`} />;
          })}
        </div>
        <div className="mt-3 flex items-center gap-1 text-[10px] text-sage/70">Less {[0, 1, 2, 4].map(n => <span key={n} className={`size-2.5 rounded-[3px] ${tone(n)}`} />)} More</div>
      </div>
    </div>
  );
}

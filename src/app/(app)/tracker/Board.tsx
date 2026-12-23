"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Status, TrackedJob } from "@/lib/applications";

// Copied, not imported: @/lib/applications pulls in the DB driver, which can't ship to the browser.
const STATUSES: Status[] = ["Saved", "Applied", "Interview", "Offer", "Rejected"];

// Same company tile colors as /jobs and /shortlist.
const TILES = ["bg-fern", "bg-pine", "bg-[#5b4a1f]", "bg-[#2d4a5b]", "bg-[#4a2d5b]"];
const tile = (s: string) => TILES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TILES.length];
const TONE: Record<Status, string> = {
  Saved: "bg-sage", Applied: "bg-[#bfe3f5]", Interview: "bg-[#f5ddb0]", Offer: "bg-lime", Rejected: "bg-red-300",
};
const put = (jobId: string, body: { status: Status; note?: string }) =>
  fetch(`/api/applications/${encodeURIComponent(jobId)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then(r => r.ok, () => false);

// Kanban: drag a card to another column. ◀ ▶ buttons do the same for keyboard and touch (native drag-and-drop doesn't work on phones).
export default function Board({ initial }: { initial: TrackedJob[] }) {
  const router = useRouter();
  const [jobs, setJobs] = useState(initial);
  const [over, setOver] = useState<Status | null>(null);
  const [error, setError] = useState("");

  const move = async (jobId: string, to: Status) => {
    const from = jobs.find(j => j.jobId === jobId)?.status;
    if (!from || from === to) return;
    const set = (s: Status) => setJobs(js => js.map(j => (j.jobId === jobId ? { ...j, status: s, updatedAt: new Date().toISOString() } : j)));
    set(to); // optimistic; roll back on failure
    setError("");
    if (await put(jobId, { status: to })) router.refresh(); // updates the stage counts above
    else { set(from); setError("Couldn't move that job. Check your connection and try again."); }
  };
  const saveNote = async (j: TrackedJob, note: string) => {
    if (note === j.note) return;
    if (await put(j.jobId, { status: j.status, note })) setJobs(js => js.map(x => (x.jobId === j.jobId ? { ...x, note } : x)));
    else setError("Couldn't save that note.");
  };

  return (
    <div className="space-y-3">
      {error && <p role="alert" className="rounded-xl bg-red-900/40 px-3 py-2 text-sm text-red-200">{error}</p>}
      <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-3 xl:grid xl:grid-cols-5 xl:overflow-visible">
        {STATUSES.map((col, ci) => {
          const list = jobs.filter(j => j.status === col);
          return (
            <section key={col} aria-label={col}
              onDragOver={e => { e.preventDefault(); setOver(col); }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
              onDrop={e => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData("text/plain"), col); }}
              className={`w-72 shrink-0 rounded-2xl p-3 ring-1 transition xl:w-auto ${over === col ? "bg-lime/10 ring-lime/50" : "bg-moss/50 ring-paper/[0.05]"}`}>
              <h2 className="mb-3 flex items-center gap-2 px-1 text-sm font-semibold">
                <span aria-hidden className={`size-2 rounded-full ${TONE[col]}`} />{col}
                <span className="ml-auto rounded-full bg-paper/[0.08] px-2 text-xs font-medium text-sage">{list.length}</span>
              </h2>
              <div className="min-h-24 space-y-2">
                {list.map(j => (
                  <article key={j.jobId} draggable
                    onDragStart={e => { e.dataTransfer.setData("text/plain", j.jobId); e.dataTransfer.effectAllowed = "move"; }}
                    className="cursor-grab rounded-xl bg-moss p-3 ring-1 ring-paper/[0.06] transition hover:ring-lime/30 active:cursor-grabbing">
                    <div className="mb-2 flex items-start gap-2.5">
                      <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-lg font-display text-sm font-bold text-paper ${tile(j.company)}`}>{j.company.charAt(0).toUpperCase()}</span>
                      <div className="min-w-0">
                        <Link href={`/shortlist/${encodeURIComponent(j.jobId)}`} draggable={false} title={j.title} className="line-clamp-2 text-sm font-medium leading-snug hover:text-lime">{j.title}</Link>
                        <p className="truncate text-xs text-sage">{j.company}{j.updatedAt && ` · ${new Date(j.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}</p>
                      </div>
                    </div>
                    <textarea aria-label={`Note for ${j.title}`} maxLength={500} rows={2} defaultValue={j.note} placeholder="Note, e.g. recruiter call Tue 3pm"
                      onBlur={e => saveNote(j, e.target.value)}
                      className="w-full rounded-lg border border-paper/10 bg-night/40 px-2 py-1 text-xs placeholder:text-sage/60" />
                    <div className="mt-1 flex justify-between text-xs">
                      {ci > 0 ? <button onClick={() => move(j.jobId, STATUSES[ci - 1])} aria-label={`Move to ${STATUSES[ci - 1]}`} className="rounded-full px-2 py-0.5 text-sage hover:bg-paper/10 hover:text-paper">◀ {STATUSES[ci - 1]}</button> : <span />}
                      {ci < STATUSES.length - 1 && <button onClick={() => move(j.jobId, STATUSES[ci + 1])} aria-label={`Move to ${STATUSES[ci + 1]}`} className="rounded-full px-2 py-0.5 text-sage hover:bg-paper/10 hover:text-paper">{STATUSES[ci + 1]} ▶</button>}
                    </div>
                  </article>
                ))}
                {!list.length && <p className="rounded-xl border border-dashed border-paper/10 px-3 py-6 text-center text-xs text-sage/60">Drop a job here</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

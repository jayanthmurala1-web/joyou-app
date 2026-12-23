import Link from "next/link";
import { Card, btn } from "@/components/ui";
import { db } from "@/lib/db";
import { trackerFor } from "@/lib/applications";
import { currentUserId } from "@/lib/session";
import Streak from "./Streak";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const userId = (await currentUserId())!;
  const d = await db();
  const [user, jobs, apps, resumes] = await Promise.all([
    d.collection("users").findOne({ _id: userId }, { projection: { name: 1, "profile.name": 1 } }),
    trackerFor(userId),
    d.collection("applications").find({ userId }, { projection: { history: 1 } }).toArray(), // history: [{ status, at }]
    d.collection("resumes").find({ userId }, { projection: { createdAt: 1, updatedAt: 1 } }).toArray(),
  ]);
  // Every dated job-search action: resumes saved and application status changes.
  const times = [
    ...resumes.map(r => (r.createdAt ?? r.updatedAt) as Date).filter(Boolean),
    ...apps.flatMap(a => ((a.history ?? []) as { at: Date }[]).map(h => h.at)),
  ].map(t => new Date(t).toISOString());

  const first = String(user?.profile?.name ?? user?.name ?? "there").split(" ")[0];
  // Funnel counts use every status an application ever had: "Applied, then Rejected" still counts as applied.
  const reached = apps.map(a => new Set(((a.history ?? []) as { status: string }[]).map(h => h.status)));
  const ever = (s: string[]) => reached.filter(r => s.some(x => r.has(x))).length;
  const stats: [string, number, string][] = [
    ["Resumes ready", jobs.length, "/shortlist"],
    ["Applied", ever(["Applied", "Interview", "Offer"]), "/tracker"],
    ["Interviews", ever(["Interview", "Offer"]), "/tracker"],
    ["Offers", ever(["Offer"]), "/tracker"],
  ];
  const next = jobs.filter(j => j.status === "Saved").slice(0, 3);

  return (
    <>
      <h1 className="mb-8 font-display text-4xl font-bold tracking-tight md:text-5xl">
        <span className="text-slate-500">Hi,</span> {first}<span className="text-lime">!</span><br />Let&apos;s land one today.
      </h1>

      <Streak times={times} />

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([label, n, href]) => (
          <Link key={label} href={href} className="group rounded-2xl border border-paper/[0.07] bg-moss p-5 transition hover:border-lime/30">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-3 font-display text-4xl font-bold">{n}</p>
            <p className="mt-1 text-xs text-slate-400 group-hover:text-lime">View →</p>
          </Link>
        ))}
      </div>

      <Card className="mt-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Apply next</h2>
          <Link href="/shortlist" className="text-sm text-slate-500 hover:text-lime">All {jobs.length} →</Link>
        </div>
        {next.length ? (
          <ul className="divide-y divide-paper/[0.06]">
            {next.map(j => (
              <li key={j.jobId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0"><p className="truncate font-medium">{j.title}</p><p className="text-sm text-slate-500">{j.company}</p></div>
                <Link href={`/shortlist/${j.jobId}`} className={btn}>Open</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-600">Nothing waiting. Ask your AI: <span className="text-paper">&quot;Find my best open jobs and save a resume for the top 3.&quot;</span></p>
        )}
      </Card>
    </>
  );
}

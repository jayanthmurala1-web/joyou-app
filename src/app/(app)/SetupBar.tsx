import Link from "next/link";
import type { ObjectId } from "mongodb";
import { db } from "@/lib/db";

// Setup checklist shown on every app page until all 4 steps are done. Every tick comes from real data.
export async function setupSteps(userId: ObjectId) {
  const d = await db();
  const has = (col: string, q: object) => d.collection(col).countDocuments({ userId, ...q }, { limit: 1 }).then(n => n > 0);
  const [facts, github, aiApp, aiKey, resume] = await Promise.all([
    has("facts", {}),
    has("connections", { provider: "github" }),
    has("oauth_tokens", { type: "refresh", expiresAt: { $gt: new Date() } }),
    has("ai_keys", {}), // an AI saved in Settings counts too
    has("resumes", {}),
  ]);
  return [
    { label: "Add your info", hint: "Upload your resume", href: "/brain", done: facts },
    { label: "Connect GitHub", hint: "Your projects become proof", href: "/connect", done: github },
    { label: "Connect your AI", hint: "ChatGPT or Claude", href: "/settings#ai-key", done: aiApp || aiKey },
    { label: "Get your first resume", hint: "Pick a job", href: "/jobs", done: resume },
  ];
}

export default async function SetupBar({ userId }: { userId: ObjectId }) {
  const steps = await setupSteps(userId);
  const done = steps.filter(s => s.done).length;
  if (done === steps.length) return null;
  return (
    <section aria-label="Account setup" className="mb-6 rounded-2xl border border-lime/20 bg-moss p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Finish setting up Joyou</h2>
        <span className="text-xs text-sage">{done} of {steps.length} done</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-paper/10" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}>
        <div className="h-full rounded-full bg-lime transition-all" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.label}>
            {s.done ? (
              <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-sage">
                <span aria-hidden className="text-lime">✓</span><span className="line-through decoration-paper/30">{s.label}</span>
                <span className="sr-only">(done)</span>
              </div>
            ) : (
              <Link href={s.href} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 ring-paper/10 hover:ring-lime/40">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-paper/10 text-[11px]">{i + 1}</span>
                <span className="min-w-0"><span className="block font-medium">{s.label}</span><span className="block truncate text-xs text-slate-500">{s.hint}</span></span>
                <span aria-hidden className="ml-auto text-lime">→</span>
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

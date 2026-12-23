"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AtsPanel from "@/components/AtsPanel";
import PageCheck from "@/components/PageCheck";
import FitResume from "@/components/FitResume";
import { Card, btn, btnGhost, input } from "@/components/ui";
import type { Bullet, Job, Resume } from "@/lib/types";

export default function Editor({ initial, job, facts }: { initial: Resume; job: Job; facts: { id: string; text: string; detail: string }[] }) {
  const router = useRouter();
  const [r, setR] = useState<Resume>(() => structuredClone(initial));
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [error, setError] = useState("");
  const dirty = JSON.stringify(r) !== JSON.stringify(initial);

  // Warn before closing/reloading the tab with unsaved edits.
  useEffect(() => {
    if (!dirty || status === "saving") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, status]);

  const update = (fn: (d: Resume) => void) => setR(prev => { const d = structuredClone(prev); fn(d); return d; });

  async function save() {
    setStatus("saving");
    const { headline, summary, skills, experience, projects } = r;
    const res = await fetch(`/api/resumes/${encodeURIComponent(r.jobId)}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ headline, summary, skills, experience, projects }),
    }).catch(() => null);
    if (res?.ok) { router.push(`/shortlist/${r.jobId}`); router.refresh(); return; }
    // Keep the user's edits on screen so nothing is lost on a failed save.
    setError((await res?.json().catch(() => null))?.error ?? "Couldn't save. Check your connection and try again.");
    setStatus("error");
  }
  // A bullet the user edits by hand is theirs; it no longer claims a fact link.
  const setBullet = (list: Bullet[], i: number, text: string) => { list[i] = { text }; };

  // The fact behind a bullet, so the user can check the claim against what they wrote.
  const proof = (id: string) => { const f = facts.find(x => x.id === id); return f ? `✓ Your fact: ${[f.text, f.detail].filter(Boolean).join("\n")}` : "✓ From a fact you have since deleted"; };
  const bulletList = (get: (d: Resume) => Bullet[]) => (
    <div className="space-y-3">
      {get(r).map((b, i) => (
        <div key={i}>
          <div className="flex gap-2">
            <textarea aria-label={`Bullet ${i + 1}`} className={`${input} min-h-16`} value={b.text}
              onChange={e => update(d => setBullet(get(d), i, e.target.value))} />
            <button className="grid size-8 shrink-0 place-items-center rounded-full text-sage hover:bg-red-900/40 hover:text-red-200" aria-label={`Remove bullet ${i + 1}`} onClick={() => update(d => { get(d).splice(i, 1); })}>✕</button>
          </div>
          <p className={`mt-1 whitespace-pre-line text-[11px] ${b.factId ? "text-lime/80" : "text-sage/70"}`}>{b.factId ? proof(b.factId) : "Your words — make sure your facts support it"}</p>
        </div>
      ))}
      <button className="rounded-full px-3 py-1 text-sm text-lime hover:bg-lime/10" onClick={() => update(d => { get(d).push({ text: "" }); })}>+ Add bullet</button>
    </div>
  );

  const section = "mb-3 text-xs font-semibold uppercase tracking-wider text-sage/80";

  return (
    <div className="space-y-6">
      {/* Sticky header: Save is always in reach while scrolling long resumes. */}
      <div className="sticky top-0 z-10 -mx-1 rounded-2xl bg-night/90 px-1 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/shortlist/${r.jobId}`} className="text-sm text-sage hover:text-lime">← {job.title} at {job.company}</Link>
            <h1 className="mt-1 flex items-center gap-3 font-display text-2xl font-bold tracking-tight md:text-3xl">
              Edit resume
              {dirty && <span className="rounded-full bg-[#5b4a1f]/60 px-2.5 py-0.5 text-xs font-medium text-[#f5ddb0]">Unsaved changes</span>}
            </h1>
          </div>
          <div className="flex gap-2">
            <button className={btnGhost} onClick={() => setR(structuredClone(initial))} disabled={!dirty}>Reset</button>
            <button className={btn} onClick={save} disabled={status === "saving" || !dirty}>{status === "saving" ? "Saving…" : "Save"}</button>
          </div>
        </div>
        {status === "error" && <p role="alert" className="mt-2 rounded-xl bg-red-900/40 px-3 py-2 text-sm text-red-200">{error}</p>}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <h2 className={section}>Header</h2>
            <input aria-label="Headline" className={input} value={r.headline} onChange={e => update(d => { d.headline = e.target.value; })} />
            <h2 className={`${section} mt-5`}>Summary</h2>
            <textarea aria-label="Summary" className={`${input} min-h-24`} value={r.summary} onChange={e => update(d => { d.summary = e.target.value; })} />
          </Card>
          <Card>
            <h2 className={section}>Skills</h2>
            <div className="space-y-3">
              {r.skills.map((s, i) => (
                <label key={i} className="block text-sm text-paper/85">{s.label}
                  <input className={`${input} mt-1`} value={s.items} onChange={e => update(d => { d.skills[i].items = e.target.value; })} />
                </label>
              ))}
            </div>
          </Card>
          {r.experience.map((e, i) => (
            <Card key={`e${i}`}>
              <h2 className={section}>Experience</h2>
              <p className="mb-3 font-semibold">{e.title} <span className="font-normal text-sage">· {e.org}</span></p>
              {bulletList(d => d.experience[i].bullets)}
            </Card>
          ))}
          {r.projects.map((p, i) => (
            <Card key={`p${i}`}>
              <h2 className={section}>Project</h2>
              <p className="mb-3 font-semibold">{p.name}</p>
              {bulletList(d => d.projects[i].bullets)}
            </Card>
          ))}
        </div>

        <div className="space-y-4 xl:sticky xl:top-28 xl:self-start">
          <PageCheck target="resume-preview" />
          <div id="resume-preview" className="overflow-hidden rounded-2xl ring-1 ring-paper/[0.08]"><FitResume resume={r} max={0.6} /></div>
          <AtsPanel resume={r} jd={job.description} />
          {/* Facts next to the preview, so you can check claims while editing. */}
          <Card>
            <details>
              <summary className="cursor-pointer font-semibold marker:text-lime">Your facts <span className="font-normal text-sage">({facts.length})</span></summary>
              <p className="mt-2 text-xs text-sage/80">Only write what these support.</p>
              <ul className="mt-2 max-h-[40vh] space-y-1.5 overflow-y-auto text-sm text-paper/80">{facts.map(f => <li key={f.id} className="flex gap-2"><span aria-hidden className="text-lime">•</span>{f.text}</li>)}</ul>
            </details>
          </Card>
        </div>
      </div>
    </div>
  );
}

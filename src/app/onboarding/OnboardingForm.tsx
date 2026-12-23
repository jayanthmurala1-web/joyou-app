"use client";
import Logo from "@/components/Logo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import PdfUpload from "@/components/PdfUpload";
import { btn, btnGhost, input, Card } from "@/components/ui";
import { EXP_TYPES, emptyCv, newId, type CvT } from "@/lib/cv";
import { LEVELS, WORKPLACES, WORK_AUTH, normalizeWorkAuth, type ProfileT } from "@/lib/profile";

// Collects the user's full career record like a job board does, so the AI never has to guess.
// Steps can be filled by uploading a resume first; every field stays editable. On Settings (inline) all steps show at once.
const STEPS = ["Your resume", "About you", "Education", "Experience", "Projects", "Achievements", "What you want"] as const;

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={`block text-sm font-medium text-slate-700 ${wide ? "sm:col-span-2" : ""}`}>{label}<div className="mt-1">{children}</div></label>;
}

type Kind = "text" | "month" | "url" | "area" | "type" | "current";
type Col<T> = { k: keyof T & string; label: string; kind?: Kind; placeholder?: string; wide?: boolean };

/** Add-as-many-as-you-want list for one CV section. */
function List<T extends { id: string }>({ title, items, set, cols, blank, add }: {
  title: string; items: T[]; set: (x: T[]) => void; cols: Col<T>[]; blank: () => T; add: string;
}) {
  const upd = (i: number, k: string, v: unknown) => set(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="text-sm text-slate-500">Nothing added yet.</p>}
      {items.map((x, i) => (
        <fieldset key={x.id} className="rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-xs font-semibold text-slate-500">{title} {i + 1}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {cols.map(c => {
              const v = (x as Record<string, unknown>)[c.k];
              const common = { "aria-label": `${title} ${i + 1}: ${c.label}`, className: input, placeholder: c.placeholder };
              if (c.kind === "current") return (
                <label key={c.k} className="flex items-center gap-2 self-end text-sm"><input type="checkbox" checked={!!v} onChange={e => upd(i, c.k, e.target.checked)} />{c.label}</label>);
              return (
                <Field key={c.k} label={c.label} wide={c.wide || c.kind === "area"}>
                  {c.kind === "area" ? <textarea {...common} rows={4} maxLength={3000} value={String(v ?? "")} onChange={e => upd(i, c.k, e.target.value)} />
                    : c.kind === "type" ? <select {...common} value={String(v)} onChange={e => upd(i, c.k, e.target.value)}>{EXP_TYPES.map(t => <option key={t}>{t}</option>)}</select>
                    : <input {...common} type={c.kind === "month" ? "month" : c.kind === "url" ? "url" : "text"} value={String(v ?? "")} onChange={e => upd(i, c.k, e.target.value)} />}
                </Field>);
            })}
          </div>
          <button type="button" className="mt-2 text-xs text-red-600 hover:underline" onClick={() => set(items.filter((_, j) => j !== i))}>Remove</button>
        </fieldset>
      ))}
      <button type="button" className={btnGhost} onClick={() => set([...items, blank()])}>+ {add}</button>
    </div>
  );
}

// inline: used on Settings. All sections on one screen, "Save profile", stays on the page.
export default function OnboardingForm({ initial, inline }: { initial: Partial<ProfileT> & { cv?: CvT }; inline?: boolean }) {
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Partial<ProfileT>>({ workplaces: [...WORKPLACES], workAuth: WORK_AUTH[0], level: LEVELS[0], ...initial, ...(initial?.workAuth && { workAuth: normalizeWorkAuth(initial.workAuth) as ProfileT["workAuth"] }) });
  const [cv, setCv] = useState<CvT>({ ...emptyCv(), ...(initial.cv ?? {}) });
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const last = STEPS.length - 1;
  const pv = (k: keyof ProfileT, v: unknown) => setP(x => ({ ...x, [k]: v }));
  const sec = <K extends "education" | "experience" | "projects" | "achievements">(k: K) => (v: CvT[K]) => setCv(c => ({ ...c, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inline && step < last) return setStep(step + 1);
    // Older fields the job filter still reads, taken from the newest education entry.
    const edu = [...cv.education].sort((a, b) => (b.end || "").localeCompare(a.end || ""))[0];
    const end = edu?.end ?? "";
    const body = {
      name: p.name ?? "", phone: p.phone ?? "", city: p.city ?? "", region: p.region ?? "", country: p.country ?? "", workAuth: p.workAuth,
      targetRoles: p.targetRoles ?? "", level: p.level, workplaces: p.workplaces ?? [], relocate: !!p.relocate, minSalary: p.minSalary ?? "",
      school: edu?.school ?? "", degree: edu ? [edu.degree, edu.field].filter(Boolean).join(" in ") : "", gpa: (edu?.grade ?? "").slice(0, 10),
      graduation: /^\d{4}-\d{2}$/.test(end) ? end : /^\d{4}$/.test(end) ? `${end}-05` : "",
      cv,
    };
    setSaving(true); setMsg(null);
    const res = await fetch("/api/me/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setSaving(false);
    if (!res.ok) return setMsg({ text: (await res.json().catch(() => null))?.error ?? "Could not save. Try again.", ok: false });
    if (inline) { setMsg({ text: "Saved ✓", ok: true }); router.refresh(); } else router.push("/connect");
  };

  const show = (n: number) => (inline ? (n === 0 ? "mb-8 space-y-3" : "mb-8 space-y-4") : step === n ? "space-y-4" : "hidden");
  const need = (n: number) => inline || step === n;
  const H = ({ n }: { n: number }) => (inline ? <h3 className="font-display text-lg font-bold">{STEPS[n]}</h3> : null);

  return (
    <div className={inline ? "" : "mx-auto max-w-2xl p-4 py-10"}>
      {!inline && <>
        <Link href="/" className="inline-block" aria-label="Joyou home"><Logo /></Link>
        <ol className="my-6 flex gap-2">
          {STEPS.map((s, i) => <li key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-indigo-600" : "bg-slate-200"}`} aria-label={`${s}${i <= step ? " (reached)" : ""}`} />)}
        </ol>
      </>}
      <Card>
        {!inline && <h1 className="mb-1 text-xl font-bold">{STEPS[step]}</h1>}
        {!inline && <p className="mb-4 text-xs text-slate-500">Step {step + 1} of {STEPS.length}. Your AI uses only what you enter here and your connected accounts.</p>}
        <form onSubmit={submit}>
          <div className={show(0)}>
            <H n={0} />
            <p className="text-sm text-slate-600">Upload your current resume (PDF) and Joyou fills every step for you. Then check each step and fix anything it got wrong. Or skip and type it in.</p>
            <PdfUpload label="Upload resume PDF" onDone={(text, ok, data) => {
              setMsg({ text, ok });
              if (ok && data?.cv) {
                setCv(data.cv as CvT);
                const c = (data.contact ?? {}) as Partial<ProfileT>;
                setP(x => ({ ...x, phone: x.phone || c.phone, city: x.city || c.city, region: x.region || c.region, country: x.country || c.country }));
              }
            }} />
          </div>

          <div className={show(1)}>
            <H n={1} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name" wide><input className={input} required maxLength={100} value={p.name ?? ""} onChange={e => pv("name", e.target.value)} /></Field>
              <Field label="Phone"><input className={input} type="tel" maxLength={30} value={p.phone ?? ""} onChange={e => pv("phone", e.target.value)} placeholder="+91 98765 43210" /></Field>
              <Field label="City"><input className={input} required={need(1)} maxLength={80} value={p.city ?? ""} onChange={e => pv("city", e.target.value)} placeholder="Hyderabad" /></Field>
              <Field label="State / region"><input className={input} maxLength={80} value={p.region ?? ""} onChange={e => pv("region", e.target.value)} placeholder="Telangana" /></Field>
              <Field label="Country"><input className={input} required={need(1)} maxLength={60} value={p.country ?? ""} onChange={e => pv("country", e.target.value)} placeholder="India" /></Field>
              <Field label="LinkedIn"><input className={input} maxLength={300} value={cv.links.linkedin} onChange={e => setCv(c => ({ ...c, links: { ...c.links, linkedin: e.target.value } }))} placeholder="linkedin.com/in/you" /></Field>
              <Field label="GitHub"><input className={input} maxLength={300} value={cv.links.github} onChange={e => setCv(c => ({ ...c, links: { ...c.links, github: e.target.value } }))} placeholder="github.com/you" /></Field>
              <Field label="Portfolio / website" wide><input className={input} maxLength={300} value={cv.links.portfolio} onChange={e => setCv(c => ({ ...c, links: { ...c.links, portfolio: e.target.value } }))} placeholder="you.com" /></Field>
              <Field label="Work authorization (where you apply)" wide>
                <select className={input} value={p.workAuth} onChange={e => pv("workAuth", e.target.value)}>{WORK_AUTH.map(w => <option key={w}>{w}</option>)}</select>
              </Field>
            </div>
            <p className="text-xs text-slate-500">Work authorization only filters jobs; it&apos;s never shown on your resume. We never ask for photo, age, gender or ID numbers.</p>
          </div>

          <div className={show(2)}>
            <H n={2} />
            <List title="Education" add="Add education" items={cv.education} set={sec("education")}
              blank={() => ({ id: newId(), school: "", degree: "", field: "", start: "", end: "", grade: "" })}
              cols={[{ k: "school", label: "College / university", wide: true, placeholder: "Vishnu Institute of Technology" }, { k: "degree", label: "Degree", placeholder: "B.Tech" },
                { k: "field", label: "Branch / major", placeholder: "Electronics & Communication" }, { k: "start", label: "Start", kind: "month" }, { k: "end", label: "End (or expected)", kind: "month" },
                { k: "grade", label: "CGPA / GPA / %", placeholder: "8.1/10" }]} />
          </div>

          <div className={show(3)}>
            <H n={3} />
            <p className="text-sm text-slate-500">Jobs, internships and freelance work. Put every result you&apos;re proud of in &quot;What you did&quot;, one per line, with real numbers. Your AI writes bullets only from this.</p>
            <List title="Role" add="Add a role" items={cv.experience} set={sec("experience")}
              blank={() => ({ id: newId(), title: "", company: "", type: "Full-time" as const, location: "", start: "", end: "", current: false, details: "", link: "" })}
              cols={[{ k: "title", label: "Job title", placeholder: "AI Product Intern" }, { k: "company", label: "Company", placeholder: "Intants" },
                { k: "type", label: "Type", kind: "type" }, { k: "location", label: "Location", placeholder: "Remote or Hyderabad" },
                { k: "start", label: "Start", kind: "month" }, { k: "end", label: "End", kind: "month" }, { k: "current", label: "I work here now", kind: "current" },
                { k: "link", label: "Certificate / offer letter link (optional)", kind: "url", wide: true },
                { k: "details", label: "What you did (one result per line)", kind: "area", placeholder: "Built a plain-English-to-SQL tool over 200+ PostgreSQL tables" }]} />
          </div>

          <div className={show(4)}>
            <H n={4} />
            <p className="text-sm text-slate-500">Connected GitHub repos are read live too. Add the projects you want on your resume, with their links.</p>
            <List title="Project" add="Add a project" items={cv.projects} set={sec("projects")}
              blank={() => ({ id: newId(), name: "", live: "", github: "", stack: "", details: "" })}
              cols={[{ k: "name", label: "Project name", wide: true, placeholder: "PaperPilot" }, { k: "live", label: "Live link", kind: "url", placeholder: "paperpilot.app" },
                { k: "github", label: "GitHub link", kind: "url", placeholder: "github.com/you/paperpilot" }, { k: "stack", label: "Tech stack", wide: true, placeholder: "Next.js, FastAPI, MongoDB" },
                { k: "details", label: "What it does and results (one per line)", kind: "area" }]} />
          </div>

          <div className={show(5)}>
            <H n={5} />
            <List title="Achievement" add="Add an achievement or certificate" items={cv.achievements} set={sec("achievements")}
              blank={() => ({ id: newId(), title: "", link: "", details: "" })}
              cols={[{ k: "title", label: "Achievement / certification", wide: true, placeholder: "1st Runner-Up, WAVE-VIT Hackathon 2024" },
                { k: "link", label: "Certificate / profile link", kind: "url", wide: true }, { k: "details", label: "Details (optional)", kind: "area" }]} />
          </div>

          <div className={show(6)}>
            <H n={6} />
            <Field label="Target roles"><input className={input} required={need(6)} maxLength={200} value={p.targetRoles ?? ""} onChange={e => pv("targetRoles", e.target.value)} placeholder="Full-Stack Engineer, AI Engineer" /></Field>
            <Field label="Experience level"><select className={input} value={p.level} onChange={e => pv("level", e.target.value)}>{LEVELS.map(l => <option key={l}>{l}</option>)}</select></Field>
            <fieldset>
              <legend className="text-sm font-medium text-slate-700">Workplace</legend>
              <div className="mt-1 flex gap-4 text-sm">
                {WORKPLACES.map(w => <label key={w} className="flex items-center gap-1"><input type="checkbox" checked={!!p.workplaces?.includes(w)}
                  onChange={e => pv("workplaces", e.target.checked ? [...(p.workplaces ?? []), w] : (p.workplaces ?? []).filter(x => x !== w))} />{w}</label>)}
              </div>
            </fieldset>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!p.relocate} onChange={e => pv("relocate", e.target.checked)} /> Open to relocation</label>
            <Field label="Minimum salary (optional)"><input className={input} maxLength={30} value={p.minSalary ?? ""} onChange={e => pv("minSalary", e.target.value)} placeholder="₹12 LPA or $90,000" /></Field>
          </div>

          {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-4 rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
          {inline ? (
            <button type="submit" className={`${btn} mt-2`} disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
          ) : (
            <div className="mt-6 flex justify-between">
              <button type="button" className={btnGhost} disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
              <button type="submit" className={btn} disabled={saving}>{step === 0 ? "Next: check your details" : step < last ? "Continue" : saving ? "Saving…" : "Save and connect accounts"}</button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}

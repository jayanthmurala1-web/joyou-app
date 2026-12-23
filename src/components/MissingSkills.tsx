"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

// Keywords this job asks for that the resume lacks. "I have this" saves it as a fact and adds it to the resume.
export default function MissingSkills({ jobId, missing }: { jobId: string; missing: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  if (!missing.length) return null;

  const add = async (skill: string) => {
    setBusy(skill); setErr("");
    const res = await fetch(`/api/resumes/${encodeURIComponent(jobId)}/skills`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ skill }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setErr((await res?.json().catch(() => null))?.error ?? "Couldn't add it. Try again.");
    router.refresh(); // new score, skills line and facts
  };

  return (
    <section className="rounded-2xl bg-moss/80 p-5 ring-1 ring-paper/[0.06]">
      <h2 className="font-display text-lg font-bold">Missing keywords <span className="text-sm font-normal text-sage">{missing.length}</span></h2>
      <p className="mt-1 text-sm text-sage">The job asks for these and your resume doesn&apos;t show them. Only add skills you have really used: they go into your facts and this resume&apos;s Skills section.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {missing.map(s => (
          <li key={s}>
            <button onClick={() => add(s)} disabled={!!busy} aria-label={`I have ${s}: add it to my facts and this resume`}
              className="rounded-full px-3 py-1 text-sm ring-1 ring-paper/15 hover:ring-lime/50 disabled:opacity-50">
              {busy === s ? "Adding…" : <>+ {s}</>}
            </button>
          </li>
        ))}
      </ul>
      {err && <p role="alert" className="mt-2 text-sm text-red-400">{err}</p>}
    </section>
  );
}

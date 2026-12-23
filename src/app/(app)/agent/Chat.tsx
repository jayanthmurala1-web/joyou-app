"use client";
import { useEffect, useRef, useState } from "react";
import { useAgent } from "./AgentProvider";

// View only: the conversation and the running request live in AgentProvider (app layout).
const STARTERS = [
  { icon: "⌕", tint: "bg-fern", title: "Jobs that fit me", sub: "Search open roles", prompt: "Find open jobs that fit my profile and tell me the best 5, with one line on why each fits." },
  { icon: "✓", tint: "bg-pine", title: "Should I apply?", sub: "Check fit on my shortlist", prompt: "Run check_fit on the jobs in my tracker and tell me which to apply to and which to skip." },
  { icon: "✎", tint: "bg-[#5b4a1f]", title: "Build a resume", sub: "Tailored, every line cited", prompt: "Pick the best-fitting job on my shortlist, check fit, then build and save a tailored resume for it." },
];

export default function Chat({ name }: { name: string }) {
  const { turns, busy, send } = useAgent()!;
  const [draft, setDraft] = useState("");
  const [hello, setHello] = useState("Hello"); // time of day only known in the browser; set after mount to avoid a hydration mismatch
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { const h = new Date().getHours(); setHello(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns]);

  const submit = (text = draft) => { if (!busy && text.trim()) { send(text.trim()); setDraft(""); } };
  const started = turns.length > 0;

  const composer = (
    <form onSubmit={e => { e.preventDefault(); submit(); }}
      className="rounded-3xl bg-gradient-to-r from-lime/70 via-fern/60 to-pine p-px shadow-[0_0_40px_-12px_rgba(198,244,50,0.35)]">
      <div className="rounded-[23px] bg-moss/95 p-3">
        <textarea aria-label="Message the agent" rows={started ? 1 : 2} maxLength={4000} value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
          placeholder="Ask anything about your job search…"
          className="w-full resize-none bg-transparent px-2 py-1 text-paper outline-none placeholder:text-sage/60" />
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="px-2 font-mono text-[10px] uppercase tracking-widest text-sage/50">Enter to send · Shift+Enter for a new line</span>
          <button aria-label="Send" disabled={busy || !draft.trim()}
            className="grid size-9 place-items-center rounded-xl bg-lime text-night transition hover:bg-[#d6fa66] disabled:opacity-40">
            {busy ? <span className="size-3 animate-pulse rounded-full bg-night" /> : <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" /></svg>}
          </button>
        </div>
      </div>
    </form>
  );

  if (!started) return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center text-center">
      <div aria-hidden className="size-20 rounded-full shadow-[0_0_60px_-6px_rgba(198,244,50,0.55)]"
        style={{ background: "radial-gradient(circle at 32% 28%, #f4ffd0 0%, #C6F432 22%, #3E8E55 58%, #1A241C 100%)" }} />
      <p className="mt-6 text-sage">{hello}, {name}</p>
      <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-tight md:text-5xl">What&apos;s on your mind?</h1>
      <p className="mt-3 text-sage/80">Find open jobs, check your fit, and build truthful resumes from your real work.</p>
      <div className="mt-8 w-full text-left">{composer}</div>
      <div className="mt-4 grid w-full gap-3 text-left sm:grid-cols-3">
        {STARTERS.map(s => (
          <button key={s.title} disabled={busy} onClick={() => submit(s.prompt)}
            className="group rounded-2xl bg-moss/70 p-3 ring-1 ring-paper/[0.06] transition hover:bg-moss hover:ring-lime/30">
            <span className="flex items-center gap-3">
              <span aria-hidden className={`grid size-9 place-items-center rounded-xl ${s.tint} text-lg text-paper`}>{s.icon}</span>
              <span className="font-medium">{s.title}</span>
            </span>
            <span className="mt-3 flex items-center justify-between text-xs text-sage/70">{s.sub}<span aria-hidden className="transition group-hover:translate-x-0.5 group-hover:text-lime">→</span></span>
          </button>
        ))}
      </div>
      <p className="mt-6 text-xs text-sage/50">Same tools and permissions as your connected AI. Never applies or sends without your permission. Chat clears on refresh.</p>
    </div>
  );

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-3xl flex-col">
      <div className="flex-1 space-y-5 pb-6">
        {turns.map((t, i) => t.role === "user" ? (
          <div key={i} className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-pine px-4 py-2.5 whitespace-pre-wrap">{t.text}</div>
        ) : (
          <div key={i} className="flex gap-3">
            <span aria-hidden className="mt-1 size-7 shrink-0 rounded-full" style={{ background: "radial-gradient(circle at 32% 28%, #f4ffd0, #C6F432 25%, #3E8E55 65%, #1A241C)" }} />
            <div className="min-w-0 flex-1">
              {!!t.steps?.length && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {t.steps.map((s, j) => (
                    <span key={j} title={s.note} className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ring-1 ${s.ok ? "text-lime ring-lime/25" : "text-amber-300 ring-amber-300/30"}`}>
                      {s.ok ? "✓" : "✗"} {s.tool.replace(/_/g, " ")}
                    </span>
                  ))}
                </div>
              )}
              <p className={`whitespace-pre-wrap leading-relaxed ${t.error ? "text-red-300" : "text-paper/90"}`}>
                {t.text || (busy && i === turns.length - 1 ? <span className="text-sage/70">Working<span className="animate-pulse">…</span></span> : "")}
              </p>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="sticky bottom-4">{composer}</div>
    </div>
  );
}

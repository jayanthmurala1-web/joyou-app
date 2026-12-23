"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, PageTitle, btn, btnGhost } from "@/components/ui";

type Action = { at: string; tool: string; category: string; ok: boolean };
type TabView = { id: string; jobId: string; company: string; title: string; status: "filling" | "ready"; filled?: { label: string; value: string }[]; note?: string; liveUrl: string | null };
type S = { ready: boolean; on: boolean; liveUrl?: string | null; endsAt?: string; perms?: { write: boolean; send: boolean }; actions?: Action[]; tabs?: TabView[] };

const SOON_MS = 2 * 60_000;
// A light refresh has no live-view URLs: keep the ones we already have.
const merge = (v: S | null, d: S): S | null => v && { ...v, perms: d.perms, actions: d.actions, tabs: d.tabs?.map(t => ({ ...t, liveUrl: v.tabs?.find(o => o.id === t.id)?.liveUrl ?? null })) };
// "type" or `click "Next"` (logged by lib/browser.ts) -> plain words.
const label = (tool: string) => tool === "type" ? "Typed in a field" : tool.startsWith("click ") ? `Clicked ${tool.slice(6)}` : tool;
const access = (p?: S["perms"]) => !p?.write ? "Your AI can only read pages. Turn on typing and clicking in" : p.send ? "Your AI can type, click and press Submit. Change this in" : "Your AI can type and click, but not press Submit. Change this in";

// The user's remote browser. They log in here themselves; their AI drives it through Joyou's browser tools.
export default function Browser() {
  const [s, setS] = useState<S | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [msLeft, setMsLeft] = useState<number | null>(null);
  const [expired, setExpired] = useState(false);
  const [view, setView] = useState<string>("main"); // "main" or an application tab id
  const [acting, setActing] = useState("");
  const load = () => fetch("/api/browser").then(r => r.json()).then(setS).catch(() => setS({ ready: false, on: false }));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!s?.endsAt) return;
    const tick = () => {
      const ms = new Date(s.endsAt!).getTime() - Date.now();
      if (ms <= 0) { setMsLeft(null); setExpired(true); setS(v => v && { ...v, on: false, liveUrl: null, endsAt: undefined }); return; }
      setMsLeft(ms);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [s?.endsAt]);
  // While open, refresh what the AI did and what it may do. ?light=1 skips the paid live-URL call, and we keep the current liveUrl so the view doesn't reload.
  useEffect(() => {
    if (!s?.on) return;
    const t = setInterval(() => fetch("/api/browser?light=1").then(r => r.json()).then(d => d.on && setS(v => merge(v, d))).catch(() => {}), 8000);
    return () => clearInterval(t);
  }, [s?.on]);

  const start = async () => {
    setBusy(true); setErr(""); setExpired(false);
    const res = await fetch("/api/browser", { method: "POST" });
    const d = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) return setErr(d?.error ?? "Couldn't start the browser.");
    setS({ ready: true, on: true, ...d });
    fetch("/api/browser?light=1").then(r => r.json()).then(d => d.on && setS(v => merge(v, d))).catch(() => {}); // perms + actions; keeps the live URL
  };
  const stop = async () => { setBusy(true); await fetch("/api/browser", { method: "DELETE" }); setBusy(false); setS(v => v && { ...v, on: false, liveUrl: null, endsAt: undefined }); };

  // Show one tab in the live view. A tab seen first in a light refresh has no URL yet, so fetch the full status.
  const open = async (id: string) => {
    setView(id);
    if (id === "main" || s?.tabs?.find(t => t.id === id)?.liveUrl) return;
    const d = await fetch("/api/browser").then(r => r.json()).catch(() => null);
    if (d?.on) setS(v => v && { ...v, ...d });
  };
  const finish = async (id: string, action: "submitted" | "discard") => {
    setActing(id);
    await fetch(`/api/browser/tabs/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    setActing(""); setView("main");
    setS(v => v && { ...v, tabs: v.tabs?.filter(t => t.id !== id) });
  };
  const tabs = s?.tabs ?? [];
  const shown = view === "main" ? null : tabs.find(t => t.id === view) ?? null;
  const liveUrl = shown ? shown.liveUrl : s?.liveUrl;

  const soon = msLeft !== null && msLeft <= SOON_MS;
  const left = msLeft === null ? "" : `${Math.floor(msLeft / 60000)}:${String(Math.floor(msLeft / 1000) % 60).padStart(2, "0")}`;

  return (
    <>
      <PageTitle title="Browser" sub="A private browser in the cloud. You log in; your AI fills the forms; you click Submit." />

      {s && !s.ready && <Card><p className="text-slate-600">The remote browser isn&apos;t set up on this server yet.</p></Card>}

      {s?.ready && !s.on && (
        <section className="relative overflow-hidden rounded-3xl border border-paper/[0.08] bg-gradient-to-br from-pine to-moss p-8">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-lime/10 blur-3xl" />
          {expired && <p role="status" className="mb-4 rounded-xl bg-amber-400/15 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-300/30">Your browser closed after 15 minutes. Anything you were logged into or had half-filled is gone. Start a new one to continue.</p>}
          <h2 className="font-display text-3xl font-bold">Let your AI do the typing<span className="text-lime">!</span></h2>
          <ol className="mt-5 space-y-3 text-sm">
            {["Start the browser and log in to the job site yourself.", "Ask your AI: \"Open this job's application and fill it from my Joyou resume.\"", "Watch it fill. Check everything, then click Submit yourself."].map((t, i) => (
              <li key={t} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-lime font-mono text-xs font-bold text-night">{i + 1}</span><span className="pt-0.5">{t}</span></li>
            ))}
          </ol>
          <button className={`${btn} mt-6`} disabled={busy} onClick={start}>{busy ? "Starting…" : expired ? "Start a new browser" : "Start browser"}</button>
          {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
          <ul className="mt-6 space-y-1 text-xs text-sage">
            <li>• Your AI can read pages. Typing and clicking need your OK in <Link href="/settings#permissions" className="underline">Settings → AI permissions</Link>.</li>
            <li>• For a job application it opens a tab per job, fills the form and attaches your resume, then waits. It never presses Submit: you check the form and press it yourself.</li>
            <li>• It never types passwords, card numbers or codes. You type those.</li>
            <li>• Closes itself after 15 minutes. Use it for company application forms; automating LinkedIn or Indeed can get your account banned.</li>
          </ul>
        </section>
      )}

      {s?.on && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 ${soon ? "bg-amber-400/15 ring-amber-300/40" : "bg-moss ring-lime/30"}`}><span className={`size-2 animate-pulse rounded-full ${soon ? "bg-amber-300" : "bg-lime"}`} />Live{left && <span className={`font-mono text-xs ${soon ? "text-amber-200" : "text-sage"}`}>· {left} left</span>}</span>
            <span className="text-sm text-slate-500">You can click and type in it too.</span>
            <button className={`${btnGhost} ml-auto`} disabled={busy} onClick={stop}>Stop browser</button>
          </div>
          {!!tabs.length && (
            <section aria-label="Applications" className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-sage">Applications · {tabs.filter(t => t.status === "ready").length} of {tabs.length} ready to submit</h3>
              {tabs.map(t => (
                <div key={t.id} className={`rounded-2xl p-4 ring-1 ${t.status === "ready" ? "bg-moss ring-lime/40" : "bg-moss/50 ring-paper/10"} ${view === t.id ? "outline outline-2 outline-lime/60" : ""}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0"><div className="truncate font-semibold">{t.title}</div><div className="truncate text-sm text-sage">{t.company}</div></div>
                    <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${t.status === "ready" ? "bg-lime text-night font-semibold" : "bg-amber-400/15 text-amber-200"}`}>
                      {t.status === "filling" && <span className="size-1.5 animate-pulse rounded-full bg-amber-300" />}{t.status === "ready" ? "Ready to submit" : "Your AI is filling it…"}
                    </span>
                    <div className="ml-auto flex flex-wrap gap-2">
                      <button className={btnGhost} onClick={() => open(view === t.id ? "main" : t.id)}>{view === t.id ? "Back to browser" : t.status === "ready" ? "Review & submit" : "Watch"}</button>
                      {t.status === "ready" && <button className={btn} disabled={acting === t.id} onClick={() => finish(t.id, "submitted")}>I submitted it</button>}
                      <button className={btnGhost} disabled={acting === t.id} onClick={() => finish(t.id, "discard")}>Discard</button>
                    </div>
                  </div>
                  {t.status === "ready" && (
                    <div className="mt-3 space-y-2 text-sm">
                      <p className="text-sage">Check every field below and in the form, then press Submit yourself on the company&apos;s page. After that click &quot;I submitted it&quot;: Joyou marks the job Applied and closes the tab.</p>
                      {t.note && <p className="rounded-lg bg-amber-400/10 px-3 py-2 text-amber-200">Your AI says: {t.note}</p>}
                      {!!t.filled?.length && (
                        <details><summary className="cursor-pointer text-sage">What the form holds now ({t.filled.length} fields)</summary>
                          <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-4 gap-y-1">{t.filled.map((f, i) => <div key={i} className="contents"><dt className="truncate text-sage">{f.label}</dt><dd className="truncate">{f.value}</dd></div>)}</dl>
                        </details>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </section>
          )}
          {soon && <p role="status" className="rounded-xl bg-amber-400/15 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-300/30">This browser closes in {left}. Finish and submit now, or you&apos;ll lose your login and what you&apos;ve filled in.</p>}
          {liveUrl
            ? <iframe key={liveUrl} src={liveUrl} title="Remote browser" className="aspect-[16/10] w-full rounded-2xl bg-white ring-1 ring-paper/10" sandbox="allow-same-origin allow-scripts" allow="clipboard-read; clipboard-write" />
            : <Card><p className="text-slate-600">Live view unavailable. <button className="underline" onClick={load}>Retry</button></p></Card>}
          {s.perms && <p className="text-xs text-sage">{access(s.perms)} <Link href="/settings#permissions" className="underline">Settings → AI permissions</Link>.</p>}
          {!!s.actions?.length && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-sage">What your AI did here</h3>
              <ul className="mt-1.5 space-y-1 text-sm">
                {s.actions.map(a => (
                  <li key={a.at + a.tool} className="flex gap-2"><span className="font-mono text-xs text-sage">{new Date(a.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span><span>{label(a.tool)}{!a.ok && <span className="text-red-500"> (failed)</span>}</span></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}

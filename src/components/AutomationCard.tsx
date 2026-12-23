"use client";
import { useEffect, useState } from "react";
import CopyButton from "./CopyButton";
import { Badge, Card, btnGhost } from "./ui";

const DAILY_PROMPT = `Every morning, use Joyou:
1. Run get_job_playbook and follow it.
2. search_jobs for new open jobs that fit my profile; pick the best 3 I don't have yet.
3. For each: save a tailored resume (follow get_resume_rules) and save people to contact.
4. If you can read my email, update my Joyou tracker from any interview invites, offers or rejections.
5. Give me a short summary: new jobs, resumes saved, people to contact.`;

const hoursSince = (d: string | null) => (d ? (Date.now() - new Date(d).getTime()) / 3_600_000 : Infinity);
const when = (d: string | null) => (d ? new Date(d).toLocaleString() : "never");

// Ready daily prompt for ChatGPT Tasks / Claude schedules, plus a check that the run actually happens.
export default function AutomationCard() {
  const [s, setS] = useState<{ lastAiVisitAt: string | null; dailyAiRun: boolean } | null>(null);
  useEffect(() => { fetch("/api/me/automation").then(r => r.json()).then(setS).catch(() => {}); }, []);
  const toggle = async (on: boolean) => {
    const res = await fetch("/api/me/automation", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ dailyAiRun: on }) });
    if (res.ok) setS(v => (v ? { ...v, dailyAiRun: on } : v));
  };
  const late = s?.dailyAiRun && hoursSince(s.lastAiVisitAt) > 30;

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">Automate it in your AI</h3>
        {s?.dailyAiRun && (late ? <Badge tone="red">Daily run missed</Badge> : <Badge tone="green">Daily run on track</Badge>)}
      </div>
      <p className="mt-2 text-sm text-slate-600">Let your AI work on your job search every morning. Paste this prompt into a scheduled task in your AI app.</p>
      <pre className="mt-3 whitespace-pre-wrap rounded bg-slate-50 p-3 text-xs text-slate-700">{DAILY_PROMPT}</pre>
      <div className="mt-2"><CopyButton text={DAILY_PROMPT} className={btnGhost} label="Copy daily prompt" /></div>
      <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-slate-600">
        <li><b>ChatGPT:</b> ask &quot;Schedule a task every day at 8am&quot; and paste the prompt (uses ChatGPT Tasks).</li>
        <li><b>Claude:</b> create a scheduled task or routine in your Claude app and paste the prompt.</li>
        <li>Your AI app must have Joyou connected, and scheduled runs must be allowed to use connectors. This depends on your app and plan, so check its help page.</li>
      </ol>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!s?.dailyAiRun} disabled={!s} onChange={e => toggle(e.target.checked)} />
        I set up a daily run. Warn me if it stops.
      </label>
      <p className="mt-2 text-xs text-slate-500">
        Last time your AI used Joyou: <b>{s ? when(s.lastAiVisitAt) : "…"}</b>
        {late && <span className="text-red-600"> · More than a day ago: your scheduled run may have stopped (expired login, plan change, or connectors not allowed in scheduled runs).</span>}
      </p>
    </Card>
  );
}

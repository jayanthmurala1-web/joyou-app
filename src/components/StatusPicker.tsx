"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Status } from "@/lib/applications";

const STATUSES: Status[] = ["Saved", "Applied", "Interview", "Offer", "Rejected"];

// Status (and optional note) for one shortlisted job, saved to the user's tracker.
export default function StatusPicker({ jobId, initial, initialNote = "", compact }: { jobId: string; initial: Status; initialNote?: string; compact?: boolean }) {
  const [status, setStatus] = useState(initial);
  const [note, setNote] = useState(initialNote);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  const save = async (s: Status, n = note) => {
    const res = await fetch(`/api/applications/${encodeURIComponent(jobId)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: s, note: n }) }).catch(() => null);
    if (res?.ok) { setStatus(s); setMsg("Saved"); setTimeout(() => setMsg(""), 1500); if (s !== status) router.refresh(); } else setMsg("Couldn't save");
  };
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Application status" className="rounded-lg border border-paper/15 px-2 py-1" value={status} onChange={e => save(e.target.value as Status)}>
          {STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
        {!compact && status === "Saved" && <button className="rounded-full bg-lime px-3 py-1 font-semibold text-night hover:bg-[#d6fa66]" onClick={() => save("Applied")}>Mark as applied</button>}
        {msg && <span className="text-xs text-slate-500">{msg}</span>}
      </div>
      <textarea aria-label="Note" maxLength={500} placeholder="Note, e.g. recruiter call Tue 3pm" value={note}
        className="w-full rounded-lg border border-paper/10 bg-night/40 px-2 py-1 text-xs placeholder:text-sage/60" rows={compact ? 2 : 3}
        onChange={e => setNote(e.target.value)} onBlur={() => note !== initialNote && save(status, note)} />
    </div>
  );
}

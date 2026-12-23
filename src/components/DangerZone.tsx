"use client";
import { useState } from "react";
import { btnGhost } from "./ui";

// Export everything, or delete the account (and the Clerk login). Two clicks to delete.
export default function DangerZone() {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const del = async () => {
    setBusy(true); setError("");
    const res = await fetch("/api/me", { method: "DELETE" }).catch(() => null);
    if (!res?.ok) { setBusy(false); return setError("Couldn't delete the account. Try again."); }
    // Clerk puts itself on window when it is on the page; in local mode there is no Clerk, so just go home.
    const clerk = (window as unknown as { Clerk?: { signOut(o: { redirectUrl: string }): Promise<void> } }).Clerk;
    await (clerk ? clerk.signOut({ redirectUrl: "/" }) : Promise.resolve()).catch(() => {});
    window.location.assign("/");
  };
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <a className={btnGhost} href="/api/me/export">Export my data</a>
        <span className="text-slate-500">Everything Joyou stores about you, as one JSON file.</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {confirm ? <>
          <button className={`${btnGhost} border-red-300 text-red-700`} disabled={busy} onClick={del}>{busy ? "Deleting…" : "Yes, delete everything"}</button>
          <button className={btnGhost} disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
        </> : <button className={`${btnGhost} text-red-600`} onClick={() => setConfirm(true)}>Delete my account</button>}
        <span className="text-slate-500">Removes your facts, resumes, connections, tracker and login. Can&apos;t be undone.</span>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </div>
  );
}

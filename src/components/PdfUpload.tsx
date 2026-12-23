"use client";
import { useState } from "react";
import { btn } from "./ui";

// Resume or LinkedIn "Save to PDF" export -> career record + facts. Same importer for both.
export default function PdfUpload({ label, onDone }: { label: string; onDone: (msg: string, ok: boolean, data?: { cv?: unknown; contact?: unknown }) => void }) {
  const [busy, setBusy] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/import/resume", { method: "POST", body });
      const data = await res.json().catch(() => null);
      if (!res.ok) onDone(data?.error ?? "Upload failed. Try again.", false);
      else onDone(data.imported ? `Read ${data.imported} items from your resume. Check each step below.` : "Nothing new found in that file.", true, data);
    } finally { setBusy(false); }
  };
  return (
    <label className={`${btn} cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
      {busy ? "Reading your PDF… (up to a minute)" : label}
      <input type="file" accept="application/pdf" className="sr-only" disabled={busy}
        onChange={e => { upload(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}

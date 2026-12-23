"use client";
import { useState } from "react";

// Phones: filters collapse behind a button so jobs show first. Large screens: always visible beside the results.
export default function FiltersToggle({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
        className="flex w-full items-center justify-between rounded-2xl bg-moss px-4 py-3 text-sm font-semibold ring-1 ring-paper/[0.06] lg:hidden">
        <span>Filters{count > 0 && <span className="ml-2 rounded-full bg-lime px-1.5 text-xs text-night">{count}</span>}</span>
        <span aria-hidden>{open ? "▲" : "▼"}</span>
      </button>
      <div className={`${open ? "mt-4 block" : "hidden"} lg:mt-0 lg:block`}>{children}</div>
    </>
  );
}

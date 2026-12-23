"use client";
import Link from "next/link";
import { btn, btnGhost } from "@/components/ui";

// Shown when a page crashes. Never prints the error itself: it can contain internal details.
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="app grid min-h-screen place-items-center bg-night p-6 text-center text-paper">
      <div className="max-w-md">
        <h1 className="font-display text-3xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-sage">Nothing was lost. Try again, and if it keeps happening, come back in a few minutes.</p>
        <div className="mt-6 flex justify-center gap-2"><button className={btn} onClick={reset}>Try again</button><Link className={btnGhost} href="/">Home</Link></div>
      </div>
    </main>
  );
}

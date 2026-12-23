import Link from "next/link";
import Logo from "@/components/Logo";
import { btn, btnGhost } from "@/components/ui";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="app grid min-h-screen place-items-center bg-night p-6 text-center text-paper">
      <div className="max-w-md">
        <div className="flex justify-center"><Logo /></div>
        <h1 className="mt-8 font-display text-4xl font-bold">That page isn&apos;t here</h1>
        <p className="mt-2 text-sage">The link may be old, or the job may have been closed.</p>
        <div className="mt-6 flex justify-center gap-2"><Link className={btn} href="/dashboard">Go to dashboard</Link><Link className={btnGhost} href="/jobs">Browse jobs</Link></div>
      </div>
    </main>
  );
}

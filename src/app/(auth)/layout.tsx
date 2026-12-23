import Link from "next/link";
import Logo from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-2">
      <aside
        className="relative hidden flex-col justify-between overflow-hidden bg-night p-10 text-paper lg:flex"
        style={{ "--logo-bang": "#C6F432", backgroundImage: "radial-gradient(60% 50% at 20% 85%, #3E8E5599, transparent), radial-gradient(50% 40% at 85% 20%, #24402Ccc, transparent)" } as React.CSSProperties}
      >
        <Link href="/" aria-label="Joyou home"><Logo size={36} /></Link>
        <div>
          <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight">Find the job.<br />Feel the <span className="text-lime">joy!</span></h1>
          <ul className="mt-8 space-y-2 text-sage">
            <li>Only jobs that are still open.</li>
            <li>Resumes built from your real work, every line cited.</li>
            <li>Your AI, your rules. Read only until you say otherwise.</li>
          </ul>
        </div>
        <p className="font-mono text-xs uppercase tracking-widest text-sage/70">Jobs in India · Works with Claude &amp; ChatGPT</p>
      </aside>
      <main className="flex flex-col items-center justify-center gap-6 p-4">
        <Link href="/" className="text-night lg:hidden" aria-label="Joyou home"><Logo size={28} /></Link>
        {children}
      </main>
    </div>
  );
}

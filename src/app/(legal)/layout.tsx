import Logo from "@/components/Logo";
import Link from "next/link";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto max-w-3xl p-4">
        <Link href="/" className="inline-block" aria-label="Joyou home"><Logo /></Link>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 px-4 pb-16 text-slate-700 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:text-slate-900 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
        {children}
      </main>
    </div>
  );
}

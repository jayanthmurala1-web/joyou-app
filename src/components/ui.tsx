// Tiny shared building blocks so every page looks the same.
export const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) =>
  <div className={`rounded-2xl border border-paper/[0.07] bg-moss p-5 ${className}`}>{children}</div>;

export const PageTitle = ({ title, sub }: { title: string; sub?: string }) => (
  <div className="mb-8"><h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>{sub && <p className="mt-2 text-slate-500">{sub}</p>}</div>
);

export const Badge = ({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "green" | "amber" | "red" | "indigo" }) => {
  const t = { slate: "bg-slate-100 text-slate-700", green: "bg-green-100 text-green-800", amber: "bg-amber-100 text-amber-800", red: "bg-red-100 text-red-700", indigo: "bg-indigo-100 text-indigo-700" }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${t}`}>{children}</span>;
};

export const btn = "inline-flex items-center justify-center rounded-full bg-lime px-4 py-2 text-sm font-semibold text-night hover:bg-[#d6fa66] disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost = "inline-flex items-center justify-center rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
export const input = "w-full rounded-xl border border-slate-300 bg-night/40 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

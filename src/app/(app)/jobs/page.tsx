import Link from "next/link";
import Form from "next/form";
import CopyButton from "@/components/CopyButton";
import { listJobs } from "@/lib/jobs";
import AutoApply from "./AutoApply";
import FiltersToggle from "./FiltersToggle";

// Real, verified-open jobs from the Joyou Jobs service, filtered there.
// next/form: filters change the URL with a client-side navigation (no full reload); still works without JS.
const PAGE = 30;
type P = string | string[] | undefined;
type Q = { q?: P; loc?: P; country?: P; workplace?: P; type?: P; exp?: P; page?: P };

const TYPES = { fulltime: "Full-time", intern: "Internship", parttime: "Part-time", contract: "Contract" } as const;
const COUNTRIES = { IN: "India", US: "United States", ALL: "All countries" } as const;
const WORKPLACES = ["Remote", "Hybrid", "Onsite"] as const;
// The jobs service tags each job from its title and the years it asks for; a posting that states neither is "mid".
const EXP = { entry: "Entry level", mid: "Mid level or not stated", senior: "Senior" } as const;

const all = (v: P) => (Array.isArray(v) ? v : v ? [v] : []);
const one = (v: P) => all(v)[0] ?? "";

const promptFor = (j: { title: string; company: string; location: string; id: string }) =>
  `Use Joyou's playbook for this job: build my tailored resume and find people to contact.\nJob ID: ${j.id}\n${j.title} at ${j.company} (${j.location})`;

const daysAgo = (iso?: string) => {
  if (!iso) return "";
  const d = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000));
  return d === 0 ? "Posted today" : d === 1 ? "Posted yesterday" : `Posted ${d} days ago`;
};
// Stable tile color per company, from the brand palette.
const TILES = ["bg-fern", "bg-pine", "bg-[#5b4a1f]", "bg-[#2d4a5b]", "bg-[#4a2d5b]"];
const tile = (s: string) => TILES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TILES.length];

export const metadata = { title: "Jobs" };

export default async function Jobs({ searchParams }: { searchParams: Promise<Q> }) {
  const p = await searchParams;
  const page = Math.max(1, Number(one(p.page)) || 1);
  const q = one(p.q).trim().slice(0, 80), loc = one(p.loc).trim().slice(0, 80);
  const types = all(p.type).filter((t): t is keyof typeof TYPES => t in TYPES);
  const places = all(p.workplace).filter(w => (WORKPLACES as readonly string[]).includes(w));
  const exps = all(p.exp).filter((e): e is keyof typeof EXP => e in EXP);
  const country = (one(p.country) in COUNTRIES ? one(p.country) : "IN") as keyof typeof COUNTRIES; // India unless chosen otherwise

  const found = await listJobs({
    q, location: loc, country, page,
    limit: PAGE,
    employment: types.map(x => TYPES[x]).join(","),
    workplace: places.join(","),
    level: exps.join(","),
  }).catch(() => null);
  if (!found || "error" in found) return <p className="rounded-2xl bg-moss/60 p-6 text-sage">{found ? found.error : "The jobs service is not reachable right now. Try again in a minute."}</p>;
  const list = found.jobs, total = found.total ?? list.length;
  const params = (n: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) if (k !== "page") all(v).forEach(x => u.append(k, x));
    u.set("page", String(n));
    return `/jobs?${u}`;
  };
  const active = types.length + places.length + exps.length + (country !== "IN" ? 1 : 0) + (q ? 1 : 0) + (loc ? 1 : 0);

  const check = (name: string, value: string, label: string, on: boolean) => (
    <label key={value} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-sm text-paper/85 hover:bg-paper/[0.04]">
      <input type="checkbox" name={name} value={value} defaultChecked={on} className="size-4 accent-[#C6F432]" />{label}
    </label>
  );

  return (
    // key: remount when the query changes, so ticks and inputs match the URL after "Clear all" or back/forward.
    <Form key={JSON.stringify(p)} action="/jobs" className="space-y-8">
      <AutoApply />
      {/* Hero + search */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pine via-moss to-night p-6 ring-1 ring-paper/[0.06] md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-lime/10 blur-3xl" />
        <h1 className="relative flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-4xl">Find your next job <span aria-hidden className="text-lime">✦</span></h1>
        <p className="relative mt-1 text-sage">Open tech jobs in India, from companies&apos; own boards, re-checked every few hours. Use the Experience filter to see entry-level roles.</p>
        <div className="relative mt-6 flex flex-col gap-1 rounded-3xl bg-paper p-2 text-night shadow-xl sm:flex-row sm:items-center sm:rounded-full">
          <label className="flex flex-1 items-center gap-2 px-4">
            <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 text-night/50" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input name="q" defaultValue={q} aria-label="Job title, keyword or company" placeholder="Job title, keyword or company" className="w-full bg-transparent py-2.5 outline-none placeholder:text-night/45" />
          </label>
          <span aria-hidden className="hidden h-8 w-px bg-night/15 sm:block" />
          <label className="flex flex-1 items-center gap-2 px-4">
            <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 text-night/50" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
            <input name="loc" defaultValue={loc} aria-label="City or state" placeholder="City or state, e.g. Bengaluru" className="w-full bg-transparent py-2.5 outline-none placeholder:text-night/45" />
          </label>
          <button className="rounded-full bg-night px-7 py-3 font-semibold text-lime transition hover:bg-pine">Search</button>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[190px_1fr]">
        {/* Filters: apply on tick (AutoApply); the button is only for browsers without JS. */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <FiltersToggle count={active}>
          <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Filters{active > 0 && <span className="ml-2 rounded-full bg-lime px-1.5 text-xs text-night">{active}</span>}</h2>
            {active > 0 && <Link href="/jobs" className="text-xs text-lime hover:underline">Clear all</Link>}
          </div>
          <fieldset><legend className="mb-1 text-xs font-semibold uppercase tracking-wider text-sage/80">Job type</legend>{Object.entries(TYPES).map(([v, l]) => check("type", v, l, types.includes(v as keyof typeof TYPES)))}</fieldset>
          <fieldset><legend className="mb-1 text-xs font-semibold uppercase tracking-wider text-sage/80">Workplace</legend>{WORKPLACES.map(w => check("workplace", w, w, places.includes(w)))}</fieldset>
          <fieldset><legend className="mb-1 text-xs font-semibold uppercase tracking-wider text-sage/80">Experience</legend>{Object.entries(EXP).map(([v, l]) => check("exp", v, l, exps.includes(v as keyof typeof EXP)))}</fieldset>
          <noscript><button className="w-full rounded-full bg-lime py-2 text-sm font-semibold text-night">Apply filters</button></noscript>
          </div>
          </FiltersToggle>
        </aside>

        {/* Results */}
        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold">{active ? "Matching jobs" : "Latest jobs"}</h2>
            <span className="text-sm text-sage">{total.toLocaleString()} {total === 1 ? "job" : "jobs"} · newest first</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {list.map(j => (
              <article key={j.id} className="flex flex-col rounded-2xl bg-moss/80 p-4 ring-1 ring-paper/[0.06] transition hover:ring-lime/30">
                <div className="flex items-start gap-3">
                  <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl font-display text-lg font-bold text-paper ${tile(j.company)}`}>{String(j.company).charAt(0).toUpperCase()}</span>
                  <div className="min-w-0">
                    <h3 title={j.title} className="line-clamp-3 font-semibold leading-snug">{j.title}</h3>
                    <p title={`${j.company} · ${j.location}`} className="truncate text-xs text-sage">{j.company} · {j.location}</p>
                  </div>
                </div>
                <div className="mb-4 mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium">
                  <span className="rounded-full bg-fern/25 px-2 py-0.5 text-lime">{j.employment_type}</span>
                  <span className="rounded-full bg-[#5b4a1f]/60 px-2 py-0.5 text-[#f5ddb0]">{j.workplace}</span>
                  {j.experience_min_years >= 2 && <span className="rounded-full bg-[#4a2d5b]/60 px-2 py-0.5 text-[#e2c8f5]">{j.experience_min_years}+ yrs</span>}
                  {j.sponsors_visa === true && <span className="rounded-full bg-[#2d4a5b]/70 px-2 py-0.5 text-[#bfe3f5]">Sponsors visa</span>}
                  {j.sponsors_visa === false && <span className="rounded-full bg-red-900/40 px-2 py-0.5 text-red-200">No sponsorship</span>}
                </div>
                <div className="mt-auto border-t border-paper/[0.07] pt-3 text-xs">
                  <p className="font-semibold text-paper">{j.salary ?? <span className="font-normal text-sage/70">Salary not listed</span>}</p>
                  <p className="mt-0.5 text-sage/70">{daysAgo(j.posted_date)}</p>
                </div>
                <div className="mt-3 flex gap-2 text-xs">
                  <a className="flex-1 rounded-full bg-paper/[0.06] py-1.5 text-center hover:bg-paper/10" href={j.job_url} target="_blank" rel="noopener noreferrer">View posting ↗</a>
                  <CopyButton text={promptFor(j)} className="flex-1 rounded-full bg-paper/[0.06] py-1.5 text-center hover:bg-paper/10" label="Copy to my AI" />
                </div>
              </article>
            ))}
          </div>
          {!list.length && <p className="rounded-2xl bg-moss/60 p-6 text-sage">No open jobs match these filters. Try removing one.</p>}

          {total > PAGE && (
            <nav className="mt-8 flex items-center justify-between text-sm">
              {page > 1 ? <Link className="rounded-full bg-moss px-4 py-2 hover:bg-pine" href={params(page - 1)}>← Previous</Link> : <span />}
              <span className="text-sage">Page {page} of {Math.ceil(total / PAGE)}</span>
              {page * PAGE < total ? <Link className="rounded-full bg-moss px-4 py-2 hover:bg-pine" href={params(page + 1)}>Next →</Link> : <span />}
            </nav>
          )}
        </section>
      </div>
    </Form>
  );
}

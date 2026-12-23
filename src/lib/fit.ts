// Fit check before writing a resume: APPLY, LOW-EFFORT APPLY or SKIP, with reasons.
// Pure function so it's unit-tested. Reads only the job's structured fields and plain-text hard lines.

export type Verdict = "APPLY" | "LOW-EFFORT APPLY" | "SKIP";
export type FitProfile = {
  workAuth?: string; level?: string; workplaces?: string[]; relocate?: boolean;
  city?: string; region?: string; country?: string; graduation?: string; // "YYYY-MM"
};
export type FitJob = {
  title: string; location?: string; workplace?: string; experience_min_years?: number;
  sponsors_visa?: boolean | null; description?: string;
};

const MAX_YEARS: Record<string, number> = { "Entry level (0-2 yrs)": 2, "Mid (3-5 yrs)": 5, "Senior (6+ yrs)": 99 };
const SENIOR_TITLE = /\b(senior|sr\.?|staff|principal|lead|manager|director|head of|architect)\b/i;
const NO_SPONSOR = /\b(no|not|unable to|cannot|can't|won't|will not|does not|doesn't)\b[^.]{0,40}\bsponsor/i;
const CITIZEN_ONLY = /\b((u\.?s\.?|indian) citizen(ship)? (is )?required|must be an? (u\.?s\.?|indian) citizen|security clearance|clearance required)\b/i;
const CITIZEN = ["Citizen of the country I'm applying in", "US citizen"]; // second one: saved before the options were country-neutral (see profile.ts)
const ENROLLED = /\b(currently enrolled|must be enrolled|returning to (school|university|college)|pursuing a (bachelor|master|degree)|enrolled in a (bachelor|master|degree))/i;
const BATCH = /\b(?:class of|graduat\w*(?: date)?(?: in| between| by)?|batch(?: of)?)\s*:?\s*((?:20\d\d)(?:\s*(?:,|or|and|-|to|–)\s*20\d\d)*)(\s*(?:or|and) (?:later|after|beyond))?/gi;

export function fitCheck(p: FitProfile, j: FitJob, now = new Date()): { verdict: Verdict; reasons: string[] } {
  const skip: string[] = [], low: string[] = [];
  const desc = j.description ?? "";
  const needsVisa = p.workAuth === "Will need visa sponsorship";
  const citizen = CITIZEN.includes(p.workAuth ?? "");

  // Work authorization.
  if (needsVisa && (j.sponsors_visa === false || NO_SPONSOR.test(desc))) skip.push("The job says it won't sponsor a visa, and you need sponsorship.");
  else if (needsVisa && j.sponsors_visa == null) low.push("The job doesn't say whether it sponsors visas.");
  if (!citizen && CITIZEN_ONLY.test(desc)) skip.push("The job requires citizenship or a security clearance.");

  // Years of experience and seniority.
  const max = p.level ? MAX_YEARS[p.level] : undefined;
  const need = j.experience_min_years ?? 0;
  if (max !== undefined && need > max + 1) skip.push(`The job asks for ${need}+ years; your level is ${p.level}.`);
  else if (max !== undefined && need > max) low.push(`The job asks for ${need}+ years, a stretch for ${p.level}.`);
  if (max === 2 && SENIOR_TITLE.test(j.title)) skip.push(`"${j.title}" is a senior title; you're entry level.`);

  // Graduation and enrollment hard lines.
  const gradYear = p.graduation ? Number(p.graduation.slice(0, 4)) : undefined;
  const graduated = p.graduation ? new Date(`${p.graduation}-28`) < now : false;
  if (ENROLLED.test(desc) && graduated) skip.push("The job requires being currently enrolled; you've graduated.");
  if (gradYear) {
    const years = new Set<number>();
    for (const m of desc.matchAll(BATCH)) {
      const ys = m[1].match(/20\d\d/g)!.map(Number);
      // "2025 - 2027" is a range; "2025, 2026" or "2025 or 2026" is a list.
      if (m[2]) for (let y = Math.min(...ys); y <= Math.min(...ys) + 8; y++) years.add(y); // "2027 or later"
      else if (ys.length === 2 &&/-|to|–/.test(m[1])) for (let y = ys[0]; y <= ys[1]; y++) years.add(y);
      else ys.forEach(y => years.add(y));
    }
    if (years.size && !years.has(gradYear)) skip.push(`The job wants graduates from ${[...years].sort().join(", ")}; you graduate in ${gradYear}.`);
  }

  // Workplace and location.
  if (j.workplace && p.workplaces?.length && !p.workplaces.includes(j.workplace)) low.push(`The job is ${j.workplace}; you prefer ${p.workplaces.join(" or ")}.`);
  // Same city or state/region counts as local (country only if neither is set); anything else needs relocation.
  const near = [p.city, p.region].filter((x): x is string => !!x && x.trim().length > 1);
  const home = near.length ? near : [p.country].filter((x): x is string => !!x && x.trim().length > 1);
  const loc = j.location;
  if (j.workplace !== "Remote" && home.length && !p.relocate && loc && !home.some(h => new RegExp(`\\b${h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(loc)))
    low.push(`The job is in ${loc}; you're in ${home.join(", ")} and not open to relocating.`);

  if (skip.length) return { verdict: "SKIP", reasons: skip };
  if (low.length) return { verdict: "LOW-EFFORT APPLY", reasons: low };
  return { verdict: "APPLY", reasons: ["No hard requirement rules you out."] };
}

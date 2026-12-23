// Pure parsing + filtering for collected jobs (no network, no database), so every rule is unit-tested.
// Joyou Jobs keeps tech roles at every level in the enabled countries and tags each with a level, so clients filter by it.

export type RawJob = {
  source: "greenhouse" | "lever" | "ashby"; token: string; company: string; externalId: string;
  title: string; location: string; countries: string[]; // country hints from the source, if any
  workplace?: string | null; employment?: string | null; description: string; url: string;
  postedAt?: string | null; salaryText?: string | null;
};

export type CollectedJob = {
  _id: string; board: string; source: RawJob["source"]; company: string; title: string; location: string;
  workplace: "Remote" | "Hybrid" | "Onsite"; employment_type: "Full-time" | "Internship" | "Part-time" | "Contract";
  experience_min_years: number; experience_max_years: number; posted_date: string;
  sponsors_visa: boolean | null; salary: string | null; description: string; job_url: string;
  country: "US" | "IN"; // jobs from before this field existed have none, and are all US
  level: "entry" | "mid" | "senior";
};

// ---- text ----
const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " ", "&#x27;": "'", "&rsquo;": "'", "&lsquo;": "'", "&ldquo;": '"', "&rdquo;": '"', "&mdash;": "-", "&ndash;": "-" };
const decode = (s: string) => s.replace(/&[a-z#0-9]+;/gi, m => ENTITIES[m] ?? (m.startsWith("&#") ? String.fromCharCode(Number(m.slice(2, -1)) || 32) : m));
/** HTML (possibly entity-escaped, as Greenhouse sends it) to readable plain text. */
export function htmlToText(html: string) {
  return decode(decode(html))
    .replace(/<\s*(br|\/p|\/h\d|\/div|\/ul|\/ol)\s*\/?>/gi, "\n").replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<[^>]+>/g, "").replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim();
}

// ---- location ----
const STATES = ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming","District of Columbia"];
const ABBR = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"];
const US_CITIES = ["San Francisco","New York","NYC","Seattle","Austin","Boston","Chicago","Los Angeles","Denver","Atlanta","Miami","Dallas","Houston","San Diego","San Jose","Palo Alto","Mountain View","Menlo Park","Sunnyvale","Redwood City","Oakland","Portland","Pittsburgh","Philadelphia","Washington DC","Brooklyn","Salt Lake City","Raleigh","Boulder","Cambridge, MA","Bay Area","Silicon Valley","Phoenix","Minneapolis","Nashville","Detroit","Columbus","Irvine","Santa Monica","Kirkland","Bellevue","Foster City","San Mateo","South San Francisco","Jersey City","Reston","Arlington","Durham","Madison","Ann Arbor"];
const NON_US = /\b(canada|toronto|vancouver|montreal|ottawa|united kingdom|\buk\b|london|england|dublin|ireland|berlin|munich|germany|paris|france|italy|milan|rome|amsterdam|belgium|brussels|austria|vienna|czech|prague|romania|bucharest|hungary|budapest|greece|athens|turkey|istanbul|ukraine|kyiv|serbia|belgrade|estonia|lithuania|latvia|scotland|edinburgh|manchester|wales|netherlands|spain|madrid|barcelona|lisbon|portugal|warsaw|poland|zurich|switzerland|stockholm|sweden|copenhagen|denmark|oslo|norway|helsinki|finland|india|bangalore|bengaluru|hyderabad|pune|mumbai|delhi|gurgaon|chennai|singapore|tokyo|japan|seoul|korea|sydney|melbourne|australia|new zealand|auckland|mexico|são paulo|sao paulo|brazil|argentina|buenos aires|colombia|bogota|chile|israel|tel aviv|emea|apac|latam|europe|asia|philippines|manila|vietnam|indonesia|jakarta|kenya|nigeria|lagos|south africa|cape town|egypt|cairo|dubai|uae|saudi|riyadh|qatar|china|beijing|shanghai|shenzhen|hong kong|taiwan|taipei)\b/i;
// India: country hints win, then the city/state text. "Indiana" and "Indianapolis" do not match (whole word "india").
const INDIA = /\b(india|bangalore|bengaluru|hyderabad|pune|mumbai|navi mumbai|delhi|new delhi|gurgaon|gurugram|noida|chennai|kolkata|ahmedabad|gandhinagar|kochi|trivandrum|thiruvananthapuram|jaipur|indore|coimbatore|chandigarh|mohali|bhubaneswar|nagpur|mysore|mysuru|karnataka|tamil nadu|telangana|maharashtra|haryana|uttar pradesh|gujarat|kerala)\b/i;
const US_WORDS = /\b(united states|usa|u\.s\.a?\.?|us[- ]remote|remote[- ,(]*(us|usa|united states)\b|\(us\)|- us\b|,\s*us\b|^us\b|americas?\b|north america)/i;
const STATE_RE = new RegExp(`\\b(${STATES.join("|")})\\b`, "i");
const ABBR_RE = new RegExp(`(^|,\\s*|\\s)(${ABBR.join("|")})(\\b|$)`);
const CITY_RE = new RegExp(`\\b(${US_CITIES.map(c => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i");

/** US-based (or US-remote)? Source country hints win; otherwise read the location text. */
export function isUS(location: string, countries: string[] = []) {
  if (countries.length) return countries.some(c => /^(us|usa|united states( of america)?)$/i.test(c.trim()));
  const l = location.trim();
  if (!l) return false;
  if (US_WORDS.test(l) || STATE_RE.test(l) || ABBR_RE.test(l) || CITY_RE.test(l)) return true;
  if (NON_US.test(l)) return false;
  // Only a bare "Remote" / "Anywhere" from a US company board counts as US-remote ("Remote - Italy" does not).
  return /^(remote|anywhere|distributed)(\s*\(?\s*(anywhere|global|worldwide)?\s*\)?)?$/i.test(l);
}

/** India-based (or India-remote)? Source country hints win; otherwise read the location text. */
export function isIndia(location: string, countries: string[] = []) {
  if (countries.length) return countries.some(c => /^(in|ind|india)$/i.test(c.trim()));
  return INDIA.test(location);
}


// ---- role and level ----
const TECH = /(engineer|engineering|developer|software|\bswe\b|\bsde\b|data|machine learning|\bml\b|\bai\b|scientist|analyst|\bsre\b|reliability|devops|security|infrastructure|platform|front[- ]?end|back[- ]?end|full[- ]?stack|mobile|\bios\b|android|cloud|\bqa\b|quality|test|research|programmer|architect)/i;
const SENIOR = /\b(senior|sr\.?|staff|principal|leads?|leaders?|leadership|managers?|director|head|vp|vice president|chief|distinguished|fellow|architect|expert)\b/i;
// Not tech roles even when the title says "engineering", "test" or "analyst".
const NON_TECH = /\b(sales|account (executive|manager)|business development|recruit(er|ing)|sourcer|talent|marketing|legal|counsel|paralegal|finance|financial|accountant|accounting|tax|payroll|deal|operations analyst|people|hr|human resources|technician|customer success|executive assistant|writer|editor|policy|commercial|procurement|asset management|operations|facilities|real estate|supply chain|program manager)\b/i;
const HIGH_LEVEL = /\b(III|IV|V|VI|L5|L6|L7|E5|E6)\b/;
const JUNIOR = /\b(new grad|graduate|entry[- ]level|junior|jr\.?|associate|early career|university|intern|internship|apprentice|residency|trainee|fresher|(?:sde|swe|engineer|developer|analyst)[- ]?1|I)\b/i;

/** Smallest years-of-experience requirement mentioned ("3+ years", "2-4 years of experience"). */
export function yearsRequired(text: string): { min: number; max: number } | null {
  const ms = [...text.matchAll(/(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*(\d{1,2})\s*)?\+?\s*years?(?:\s+of)?(?:\s+\w+){0,4}?\s+(?:experience|exp\b)/gi)];
  const ranges = ms.map(m => ({ min: Number(m[1]), max: m[2] ? Number(m[2]) : Number(m[1]) + 2 })).filter(r => r.min <= 20 && r.max >= r.min);
  if (!ranges.length) return null;
  return ranges.reduce((a, b) => (b.min < a.min ? b : a));
}

/** entry / mid / senior from the title and the years the posting asks for. Unknown counts as mid. */
export function levelOf(title: string, description: string): CollectedJob["level"] {
  if (SENIOR.test(title) || HIGH_LEVEL.test(title)) return "senior";
  const y = yearsRequired(description);
  if (y && y.min >= 4) return "senior";
  if (JUNIOR.test(title) || (y && y.min <= 1)) return "entry";
  return "mid";
}


// ---- visa, salary, workplace, employment ----
export function sponsorsVisa(text: string): boolean | null {
  if (/(not|unable to|cannot|can't|won't|will not|does not|do not|no longer)\s+(be\s+able\s+to\s+)?(offer|provide|support|sponsor)[^.]{0,40}(sponsor|visa)|no (visa )?sponsorship|without (the need for )?(current or future )?(visa )?sponsorship|not eligible for (visa )?sponsorship/i.test(text)) return false;
  if (/(will|can|able to|does|do|happy to|open to)\s+(provide|offer|support)?\s*(visa\s+)?sponsor(ship)?|sponsorship (is )?(available|provided|offered)|h-?1b (sponsorship|transfer)/i.test(text)) return true;
  return null;
}

const money = (s: string) => { const n = Number(s.replace(/[,\s$]/g, "").replace(/k$/i, "")); return /k$/i.test(s.trim()) ? n : n >= 1000 ? Math.round(n / 1000) : n; };
export function salaryFrom(summary: string | null | undefined, text: string): string | null {
  const src = summary || text;
  const m = src.match(/\$\s?(\d{2,3}(?:,\d{3})+|\d{2,3}(?:\.\d+)?\s?[kK])\s*(?:-|–|—|to)\s*\$?\s?(\d{2,3}(?:,\d{3})+|\d{2,3}(?:\.\d+)?\s?[kK])/);
  if (!m) return summary?.trim().slice(0, 60) || null;
  const lo = money(m[1]), hi = money(m[2]);
  return lo >= 15 && hi >= lo && hi < 2000 ? `$${lo}k - $${hi}k` : null;
}

export function workplaceOf(hint: string | null | undefined, location: string): CollectedJob["workplace"] {
  const s = `${hint ?? ""} ${location}`.toLowerCase();
  if (/hybrid/.test(s)) return "Hybrid";
  if (/remote/.test(s)) return "Remote";
  return "Onsite";
}

export function employmentOf(hint: string | null | undefined, title: string): CollectedJob["employment_type"] {
  const s = `${hint ?? ""} ${title}`.toLowerCase();
  if (/intern/.test(s)) return "Internship";
  if (/part[- ]?time/.test(s)) return "Part-time";
  if (/contract|temporary|fixed[- ]term/.test(s)) return "Contract";
  return "Full-time";
}

/** Countries to collect when the caller does not say. The collector passes the real list from COLLECT_COUNTRIES in the environment. */
export const COLLECT_COUNTRIES: readonly ("US" | "IN")[] = ["IN", "US"];

/** Normalize one raw job. Returns null when it isn't an early-career tech role in the US or India. */
export function normalize(raw: RawJob, enabled: readonly ("US" | "IN")[] = COLLECT_COUNTRIES): CollectedJob | null {
  const title = raw.title.trim();
  if (!title || !raw.url || !TECH.test(title) || NON_TECH.test(title)) return null;
  // A job listed in both countries gets the first enabled one, US first.
  const country = (["US", "IN"] as const).find(c => enabled.includes(c) && (c === "US" ? isUS(raw.location, raw.countries) : isIndia(raw.location, raw.countries)));
  if (!country) return null;
  const description = raw.description.slice(0, 20_000);
  const y = yearsRequired(description);
  const junior = JUNIOR.test(title);
  return {
    _id: `${raw.source}:${raw.token}:${raw.externalId}`, board: `${raw.source}:${raw.token}`, source: raw.source,
    company: raw.company, title, location: raw.location.trim() || "Remote",
    workplace: workplaceOf(raw.workplace, raw.location), employment_type: employmentOf(raw.employment, title),
    experience_min_years: y?.min ?? 0, experience_max_years: y?.max ?? (junior ? 2 : 3),
    posted_date: (raw.postedAt ? new Date(raw.postedAt) : new Date()).toISOString().slice(0, 10),
    sponsors_visa: sponsorsVisa(description), salary: salaryFrom(raw.salaryText, description),
    description, job_url: raw.url, country, level: levelOf(title, description),
  };
}

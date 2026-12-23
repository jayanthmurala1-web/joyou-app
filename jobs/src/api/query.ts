// Turns URL parameters into a database filter. Pure (no network, no database) so every rule is unit-tested.
export const MAX_LIMIT = 50;
export const DEFAULT_LIMIT = 20;
export const MAX_FULL_LIMIT = 200; // with full=1 (descriptions included), for clients that rank jobs themselves
const MAX_SKIP = 5000; // page numbers stop here; deeper than this, use cursor

const WORKPLACES = ["Remote", "Hybrid", "Onsite"];
const EMPLOYMENT = ["Full-time", "Internship", "Part-time", "Contract"];
const LEVELS = ["entry", "mid", "senior"];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const list = (v: string | null) => (v ? v.split(",").map(s => s.trim()).filter(Boolean) : []);

export type Parsed = { ok: true; filter: Record<string, unknown>; limit: number; skip: number; paged: boolean; full: boolean } | { ok: false; error: string };

export const encodeCursor = (d: { posted_date: string; _id: string }) => Buffer.from(JSON.stringify([d.posted_date, d._id])).toString("base64url");
function decodeCursor(c: string): [string, string] | undefined {
  try {
    const v = JSON.parse(Buffer.from(c, "base64url").toString("utf8"));
    return Array.isArray(v) && typeof v[0] === "string" && typeof v[1] === "string" && v[0].length <= 20 && v[1].length <= 200 ? [v[0], v[1]] : undefined;
  } catch { return undefined; }
}

/** Parameters: country (IN default, US, ALL), q, location, company, workplace, employment, level (comma lists), min/max_experience_years, sponsors_visa=true,
 *  limit, page (adds a total), cursor, ids, full=1 (include descriptions, limit up to 200). */
export function parseList(sp: URLSearchParams): Parsed {
  const and: Record<string, unknown>[] = [{ open: true }];
  const bad = (error: string): Parsed => ({ ok: false, error });

  const country = (sp.get("country") ?? "IN").toUpperCase();
  if (!["IN", "US", "ALL"].includes(country)) return bad("country must be IN, US or ALL");
  if (country !== "ALL") and.push({ country });

  const q = sp.get("q")?.trim();
  if (q) {
    if (q.length > 80) return bad("q is too long (80 characters at most)");
    // shortcut: a regex scan over title, company, location and description; fine for tens of thousands of jobs, move to a text index after that.
    and.push({ $or: ["title", "company", "location", "description"].map(k => ({ [k]: { $regex: escapeRe(q), $options: "i" } })) });
  }
  const location = sp.get("location")?.trim();
  if (location) {
    if (location.length > 80) return bad("location is too long (80 characters at most)");
    and.push({ location: { $regex: escapeRe(location), $options: "i" } });
  }
  if (sp.get("sponsors_visa") === "true") and.push({ sponsors_visa: true });
  const company = sp.get("company")?.trim();
  if (company) and.push({ company: { $regex: `^${escapeRe(company.slice(0, 80))}$`, $options: "i" } });

  for (const [param, field, allowed] of [["workplace", "workplace", WORKPLACES], ["employment", "employment_type", EMPLOYMENT], ["level", "level", LEVELS]] as const) {
    const vals = list(sp.get(param));
    if (vals.some(v => !allowed.includes(v))) return bad(`${param} must be one of: ${allowed.join(", ")}`);
    if (vals.length) and.push({ [field]: { $in: vals } });
  }

  const maxExp = sp.get("max_experience_years");
  if (maxExp !== null) {
    const n = Number(maxExp);
    if (!Number.isInteger(n) || n < 0 || n > 30) return bad("max_experience_years must be a whole number from 0 to 30");
    and.push({ experience_min_years: { $lte: n } });
  }

  const minExp = sp.get("min_experience_years");
  if (minExp !== null) {
    const n = Number(minExp);
    if (!Number.isInteger(n) || n < 0 || n > 30) return bad("min_experience_years must be a whole number from 0 to 30");
    and.push({ experience_min_years: { $gte: n } });
  }

  const ids = list(sp.get("ids"));
  if (ids.length) {
    if (ids.length > MAX_LIMIT || ids.some(i => i.length > 200)) return bad(`ids takes at most ${MAX_LIMIT} ids`);
    and.push({ _id: { $in: ids } });
  }

  const full = sp.get("full") === "1";
  const maxLimit = full ? MAX_FULL_LIMIT : MAX_LIMIT;
  const rawLimit = sp.get("limit");
  const limit = rawLimit === null ? DEFAULT_LIMIT : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) return bad(`limit must be a whole number from 1 to ${maxLimit}`);

  const rawPage = sp.get("page");
  const page = rawPage === null ? 1 : Number(rawPage);
  if (!Number.isInteger(page) || page < 1 || (page - 1) * limit > MAX_SKIP) return bad(`page must be a whole number from 1 (up to ${MAX_SKIP} jobs deep)`);
  if (rawPage !== null && sp.get("cursor")) return bad("use page or cursor, not both");

  const cursor = sp.get("cursor");
  if (cursor) {
    const c = decodeCursor(cursor);
    if (!c) return bad("cursor is not valid");
    and.push({ $or: [{ posted_date: { $lt: c[0] } }, { posted_date: c[0], _id: { $lt: c[1] } }] }); // newest first, ties broken by id
  }
  return { ok: true, filter: { $and: and }, limit, skip: (page - 1) * limit, paged: rawPage !== null, full };
}

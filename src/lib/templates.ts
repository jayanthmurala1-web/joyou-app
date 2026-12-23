// Resume templates. All are ATS-safe: the body is one column of real text with standard headings,
// no tables, photos or icons. They differ in design (header layout, heading style, font, colour,
// spacing, date placement) and in section order (what a recruiter sees first).

export type Section = "summary" | "skills" | "experience" | "projects" | "education" | "achievements";
// A slot in the section order: a built-in section, or the n-th user-defined section of a custom template.
export type Slot = Section | `extra:${number}`;
export type TemplateId = "classic" | "modern" | "compact" | "newgrad" | "technical" | "experienced" | "custom";

export const ACCENTS = { navy: "#002952", black: "#111111", indigo: "#4338ca", teal: "#0f766e", maroon: "#7f1d1d", slate: "#334155" } as const;
export type Accent = keyof typeof ACCENTS;

export type Design = {
  font: "serif" | "sans" | "garamond";
  header: "center" | "left" | "split" | "band";
  heading: "rule" | "side" | "bar" | "caps" | "thick" | "double";
  density: "normal" | "compact";
  dates: "right" | "below";
  accent: Accent;
};

const STANDARD: Section[] = ["summary", "skills", "experience", "projects", "education", "achievements"];

export const TEMPLATES: { id: Exclude<TemplateId, "custom">; name: string; note: string; bestFor: string; design: Design; order: Section[] }[] = [
  { id: "classic", name: "Classic", note: "Centered name, small-caps headings over a thin rule.", bestFor: "Any role",
    design: { font: "serif", header: "center", heading: "rule", density: "normal", dates: "right", accent: "navy" }, order: STANDARD },
  { id: "modern", name: "Modern", note: "Large coloured name, headings marked with a side bar.", bestFor: "Startups, product companies",
    design: { font: "sans", header: "left", heading: "side", density: "normal", dates: "right", accent: "indigo" }, order: STANDARD },
  { id: "compact", name: "Compact", note: "Contact on the right, shaded heading strips, tight spacing.", bestFor: "Lots of content",
    design: { font: "sans", header: "split", heading: "bar", density: "compact", dates: "right", accent: "slate" }, order: STANDARD },
  { id: "newgrad", name: "New Grad", note: "Education and projects first, airy spaced headings.", bestFor: "Students and freshers",
    design: { font: "sans", header: "center", heading: "caps", density: "normal", dates: "below", accent: "teal" },
    order: ["summary", "education", "projects", "skills", "experience", "achievements"] },
  { id: "technical", name: "Technical", note: "Dark header band, skills and projects first.", bestFor: "Engineering roles",
    design: { font: "sans", header: "band", heading: "thick", density: "normal", dates: "right", accent: "black" },
    order: ["summary", "skills", "projects", "experience", "achievements", "education"] },
  { id: "experienced", name: "Experienced", note: "Garamond, double-rule headings, work history first.", bestFor: "3+ years of experience",
    design: { font: "garamond", header: "left", heading: "double", density: "normal", dates: "right", accent: "maroon" },
    order: ["summary", "experience", "skills", "projects", "achievements", "education"] },
];

export const templateById = (id?: string) => TEMPLATES.find(t => t.id === id) ?? TEMPLATES[0];
export const isTemplateId = (id: unknown): id is TemplateId => id === "custom" || TEMPLATES.some(t => t.id === id);

// Custom template: the user's own design, from the same safe options (never free-form CSS).
export type Custom = Design & { order: Slot[]; extras: string[] };
export const DEFAULT_CUSTOM: Custom = { ...TEMPLATES[0].design, order: STANDARD, extras: [] };
export const MAX_EXTRAS = 4;
const EXTRA_TITLE = /^[A-Za-z0-9][A-Za-z0-9 &/+.,()-]{0,39}$/;

const OPTIONS = {
  font: ["serif", "sans", "garamond"], header: ["center", "left", "split", "band"],
  heading: ["rule", "side", "bar", "caps", "thick", "double"], density: ["normal", "compact"], dates: ["right", "below"],
} as const;

/** Validates untrusted custom settings: every field from the allowed lists; extras are short plain titles;
 *  order = the six built-in sections plus each extra section, once each. */
export function parseCustom(x: unknown): Custom | null {
  const c = x as Partial<Custom> | null;
  if (!c) return null;
  const extras = (c.extras ?? []).map(t => String(t).trim());
  if (extras.length > MAX_EXTRAS || extras.some(t => !EXTRA_TITLE.test(t))) return null;
  if (new Set(extras.map(t => t.toLowerCase())).size !== extras.length) return null;
  const want = [...STANDARD, ...extras.map((_, i) => `extra:${i}`)].sort().join();
  if (!Array.isArray(c.order) || [...c.order].sort().join() !== want) return null;
  for (const [k, allowed] of Object.entries(OPTIONS)) if (!(allowed as readonly string[]).includes(c[k as keyof typeof OPTIONS] as string)) return null;
  if (!Object.hasOwn(ACCENTS, c.accent ?? "")) return null;
  return { font: c.font!, header: c.header!, heading: c.heading!, density: c.density!, dates: c.dates!, accent: c.accent!, order: c.order, extras };
}

/** Design + section order for a resume. Old or partial custom settings fall back to the defaults. */
export function layoutFor(templateId?: string, custom?: Partial<Custom>): { design: Design; order: Slot[]; extras: string[] } {
  if (templateId === "custom") {
    const c = parseCustom({ ...DEFAULT_CUSTOM, ...custom }) ?? DEFAULT_CUSTOM;
    return { design: c, order: c.order, extras: c.extras };
  }
  const t = templateById(templateId);
  return { design: t.design, order: t.order, extras: [] };
}
export const extraIndex = (slot: Slot) => (slot.startsWith("extra:") ? Number(slot.slice(6)) : -1);
export const orderFor = (templateId?: string, custom?: Partial<Custom>) => layoutFor(templateId, custom).order;

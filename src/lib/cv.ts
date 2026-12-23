import { z } from "zod";

// The user's career record, collected in onboarding like a job board: education, roles, projects, achievements, links.
// Each entry becomes a citable fact (source "cv"). Resumes take names, titles, dates and links from here, never from the AI.

const t = (max: number) => z.string().trim().max(max).default("");
/** https URL only (http is upgraded). Anything else (javascript:, mailto:, plain words) is rejected. */
export const Url = z.string().trim().max(300).transform(s => (s && !/^[a-z]+:/i.test(s) ? `https://${s}` : s.replace(/^http:/i, "https:")))
  .refine(s => s === "" || (/^https:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(s) && !/["'<>\s]/.test(s)), "Links must be web addresses like github.com/you")
  .default("");
const Id = z.string().regex(/^[a-z0-9]{6,16}$/);
const Month = z.string().trim().regex(/^(\d{4}(-\d{2})?)?$/, "Use a year or month").default(""); // "2024" or "2024-06"

export const EXP_TYPES = ["Full-time", "Part-time", "Internship", "Freelance", "Contract"] as const;

export const Links = z.object({ linkedin: Url, github: Url, portfolio: Url }).strict();
export const Education = z.object({ id: Id, school: t(150).pipe(z.string().min(1, "Add the college name")), degree: t(150), field: t(100), start: Month, end: Month, grade: t(30) }).strict();
export const Experience = z.object({
  id: Id, title: t(100).pipe(z.string().min(1, "Add the job title")), company: t(100).pipe(z.string().min(1, "Add the company")),
  type: z.enum(EXP_TYPES).default("Full-time"), location: t(80), start: Month, end: Month, current: z.boolean().default(false),
  details: t(3000), link: Url,
}).strict();
export const Project = z.object({ id: Id, name: t(100).pipe(z.string().min(1, "Add the project name")), live: Url, github: Url, stack: t(300), details: t(3000) }).strict();
export const Achievement = z.object({ id: Id, title: t(200).pipe(z.string().min(1, "Add the achievement")), link: Url, details: t(1000) }).strict();

export const Cv = z.object({
  links: Links.default({ linkedin: "", github: "", portfolio: "" }),
  education: z.array(Education).max(6).default([]),
  experience: z.array(Experience).max(12).default([]),
  projects: z.array(Project).max(15).default([]),
  achievements: z.array(Achievement).max(15).default([]),
}).strict();
export type CvT = z.infer<typeof Cv>;
export const emptyCv = (): CvT => Cv.parse({});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (m: string) => (m.length === 7 ? `${MONTHS[Number(m.slice(5)) - 1] ?? ""} ${m.slice(0, 4)}` : m);
/** "Jun 2024 - Jul 2024", "Oct 2025 - Present", "2022 - 2026". */
export const span = (start: string, end: string, current = false) =>
  [month(start), current ? "Present" : month(end)].filter(Boolean).join(" - ");

/** Text shown for a link on the resume: "github.com/you/repo". */
export const linkText = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
/** Short label a resume uses for a link, like the user's own resume: GitHub / Live / Certificate / Profile. */
export function linkLabel(url: string, kind: "project" | "achievement" | "experience") {
  const host = linkText(url).split("/")[0].toLowerCase();
  if (host === "github.com" && kind === "project") return "GitHub";
  if (kind === "project") return "Live";
  if (/leetcode|codeforces|hackerrank|codechef|kaggle|github|linkedin/.test(host)) return "Profile";
  return "Certificate";
}

export type CvFact = { ref: string; kind: "education" | "experience" | "project" | "achievement"; text: string; detail: string; links: string[] };

/** One citable fact per CV entry. text is the readable header (fits the 500-char fact text); detail holds the full write-up. */
export function cvFacts(cv: CvT): CvFact[] {
  return [
    ...cv.education.map(e => ({ ref: `edu:${e.id}`, kind: "education" as const, links: [],
      text: [`${[e.degree, e.field].filter(Boolean).join(", ")}${e.degree || e.field ? ", " : ""}${e.school}`, span(e.start, e.end), e.grade && `Grade: ${e.grade}`].filter(Boolean).join(". "), detail: "" })),
    ...cv.experience.map(e => ({ ref: `exp:${e.id}`, kind: "experience" as const, links: e.link ? [e.link] : [],
      text: `${e.title}, ${e.company} (${e.type}${e.location ? `, ${e.location}` : ""}, ${span(e.start, e.end, e.current)})`, detail: e.details })),
    ...cv.projects.map(p => ({ ref: `proj:${p.id}`, kind: "project" as const, links: [p.live, p.github].filter(Boolean),
      text: `${p.name}${p.stack ? ` (${p.stack})` : ""}`, detail: p.details })),
    ...cv.achievements.map(a => ({ ref: `ach:${a.id}`, kind: "achievement" as const, links: a.link ? [a.link] : [], text: a.title, detail: a.details })),
  ].map(f => ({ ...f, text: f.text.slice(0, 500) }));
}

/** Short random id for a new CV entry. */
export const newId = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");

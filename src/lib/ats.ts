import type { Resume } from "./types";

// "ATS readiness" = JD keyword match + format checks an ATS cares about. Not an official ATS score; none exists.

export const SKILLS = ["TypeScript", "JavaScript", "Python", "Java", "C#", "C++", "Go", "Rust", "Kotlin", "SQL", "NoSQL", "PostgreSQL", "MySQL",
  "MongoDB", "Redis", "GraphQL", "React", "React Native", "Next.js", "Vue", "Angular", "Node.js", "Express", "NestJS", "FastAPI", "Django",
  "Flask", "Spring Boot", "AWS", "GCP", "Azure", "Docker", "Kubernetes", "Terraform", "Linux", "Git", "CI/CD", "GitHub Actions",
  "REST APIs", "microservices", "Kafka", "LLM", "RAG", "machine learning", "Agile", "testing", "Jest", "Playwright", "Selenium"];

export const BUZZWORDS = ["spearheaded", "leveraged", "passionate", "dynamic", "synergy", "results-driven", "detail-oriented", "rockstar",
  "ninja", "utilize", "cutting-edge", "seamless", "robust", "delve", "tapestry", "go-getter", "proven track record"];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const mentions = (text: string, term: string) =>
  new RegExp(`(^|[^a-z0-9])${escape(term.toLowerCase())}($|[^a-z0-9+#])`).test(text.toLowerCase());

export function resumeText(r: Resume) {
  return [r.headline, r.summary, ...r.skills.map(s => s.items), ...r.experience.flatMap(e => e.bullets.map(b => b.text)),
    ...r.projects.flatMap(p => [p.tech, ...p.bullets.map(b => b.text)]), ...(r.achievements ?? []).map(b => b.text)].join("\n");
}

export type Issue = { level: "fail" | "warn" | "tip"; msg: string };

export function atsCheck(r: Resume, jd: string) {
  const text = resumeText(r);
  const wanted = SKILLS.filter(s => mentions(jd, s));
  const found = wanted.filter(s => mentions(text, s));
  const missing = wanted.filter(s => !found.includes(s));
  const issues: Issue[] = [];
  const bullets = [...r.experience.flatMap(e => e.bullets), ...r.projects.flatMap(p => p.bullets)];

  if (!r.contact.some(c => c.includes("@"))) issues.push({ level: "fail", msg: "No email in contact line." });
  if (!r.contact.some(c => /\d{3}.*\d{4}/.test(c))) issues.push({ level: "warn", msg: "No phone number in contact line." });
  if (bullets.length === 0) issues.push({ level: "fail", msg: "Resume has no bullets." });
  for (const b of bullets) {
    const short = b.text.slice(0, 40);
    const buzz = BUZZWORDS.find(w => mentions(b.text, w));
    if (buzz) issues.push({ level: "fail", msg: `"${short}…" uses the buzzword "${buzz}".` });
    if (b.text.length > 220) issues.push({ level: "warn", msg: `"${short}…" is too long (keep under 220 characters).` });
    if (!b.factId) issues.push({ level: "warn", msg: `"${short}…" is not linked to a fact. Make sure it's true.` });
  }
  // Recruiter tip, not an ATS rule: one note, only when most bullets lack a number.
  const withNumbers = bullets.filter(b => /\d/.test(b.text)).length;
  if (bullets.length >= 4 && withNumbers < bullets.length / 3)
    issues.push({ level: "tip", msg: "Writing tip: most bullets have no numbers. Add real ones (users, time saved, size) where your facts have them." });

  return { score: wanted.length ? Math.round((found.length / wanted.length) * 100) : 100, found, missing, issues };
}

/** Rank jobs by how many of the skills they ask for appear in the user's facts. Ties go to the newest. */
type Rankable = { description?: unknown; posted_date?: unknown };
export function rankJobs<J extends object>(jobs: J[], factText: string) {
  const mine = SKILLS.filter(s => mentions(factText, s));
  return jobs.map(j => {
    const wanted = SKILLS.filter(s => mentions(String((j as Rankable).description ?? ""), s));
    const matched = wanted.filter(s => mine.includes(s));
    // Sort key adds 1 to the bottom so a job naming one skill (1/1) doesn't outrank one where the user has 3 of 3.
    return { job: j, match: wanted.length ? Math.round((matched.length / wanted.length) * 100) : 0, key: matched.length / (wanted.length + 1), matched, missing: wanted.filter(s => !matched.includes(s)) };
  }).sort((a, b) => b.key - a.key || b.matched.length - a.matched.length || String((b.job as Rankable).posted_date ?? "").localeCompare(String((a.job as Rankable).posted_date ?? "")));
}

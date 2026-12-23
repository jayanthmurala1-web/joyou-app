import nspell from "nspell";

// Spellcheck for resume text. Words the user's own facts, skills or the job description use are always allowed
// (project names, company names, "Kubernetes"), so only real typos are flagged.
let checker: Promise<ReturnType<typeof nspell>> | undefined;
const load = () => (checker ??= import("dictionary-en").then(m => nspell({ aff: Buffer.from(m.default.aff), dic: Buffer.from(m.default.dic) })));

// Standard engineering words the English dictionary lacks; flagging them made the AI rewrite correct resumes.
const TECH = new Set(("backend frontend fullstack microservice microservices codebase codebases devops dataset datasets serverless " +
  "middleware runtime runtimes refactor refactored refactoring monorepo repo repos async webhook webhooks toolchain hackathon " +
  "hackathons onboarding scalable scalability latency throughput frontends backends dashboards autoscaling containerized " +
  "kubernetes postgres mongodb nodejs github gitlab").split(" "));

const tokens = (s: string) => s.match(/[A-Za-z][A-Za-z'’]*[A-Za-z]|[A-Za-z]/g) ?? [];

/** Misspelled words in `text`, ignoring anything that appears in `known` (facts, skills, job text). */
export async function typos(text: string, known: string): Promise<string[]> {
  const sp = await load();
  const allowed = new Set(tokens(known).map(w => w.toLowerCase()));
  const bad = new Set<string>();
  for (const raw of tokens(text)) {
    const w = raw.replace(/[’']s$/i, "").replace(/’/g, "'");
    if (w.length < 3 || allowed.has(w.toLowerCase()) || TECH.has(w.toLowerCase())) continue;
    if (/^[A-Z]{2,}s?$/.test(w) || /[a-z][A-Z]/.test(w)) continue; // acronyms (API, SDKs) and camelCase names (PostgreSQL, iOS)
    if (!sp.correct(w) && !sp.correct(w.toLowerCase())) bad.add(w);
  }
  return [...bad];
}

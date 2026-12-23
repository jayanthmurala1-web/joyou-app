export type Repo = {
  full_name: string; name: string; description: string | null; language: string | null;
  topics?: string[]; stargazers_count: number; fork: boolean; archived: boolean; private: boolean;
};
export type ImportedFact = { kind: "project" | "skill"; ref: string; text: string };

// shortcut: owner's first 300 repos (3 pages), skips README parsing; upgrade if users have more.
export async function fetchRepos(token: string): Promise<Repo[] | "unauthorized"> {
  const repos: Repo[] = [];
  for (let page = 1; page <= 3; page++) {
    const res = await fetch(`https://api.github.com/user/repos?type=owner&sort=pushed&per_page=100&page=${page}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      cache: "no-store", signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 401) return "unauthorized";
    if (!res.ok) throw new Error(`GitHub API error ${res.status}`);
    const batch: Repo[] = await res.json();
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

// Pure mapping: one project fact per real repo, one skill fact per language. No AI, no guessing.
export function reposToFacts(repos: Repo[]): ImportedFact[] {
  // Skip empty-looking repos (no description, topics or stars): they make useless facts.
  const real = repos.filter(r => !r.fork && !r.archived && !r.private && (r.description?.trim() || r.topics?.length || r.stargazers_count > 0));
  const projects: ImportedFact[] = real.map(r => {
    const parts = [`${r.name}: ${r.description?.trim() || "No description"}`];
    if (r.language) parts.push(`Built with ${r.language}`);
    if (r.topics?.length) parts.push(`Topics: ${r.topics.join(", ")}`);
    if (r.stargazers_count > 0) parts.push(`${r.stargazers_count} GitHub star${r.stargazers_count === 1 ? "" : "s"}`);
    return { kind: "project", ref: `repo:${r.full_name}`, text: (parts.join(". ") + ".").slice(0, 500) };
  });
  const languages = [...new Set(real.map(r => r.language).filter((l): l is string => !!l))];
  const skills: ImportedFact[] = languages.map(l => ({ kind: "skill", ref: `lang:${l}`, text: l }));
  return [...projects, ...skills];
}

// ---- Live repo reading for resumes: which files to open, and what to keep from them. ----

/** Dependency/stack files we read to learn the real tech stack (root only). */
export const MANIFESTS = ["package.json", "requirements.txt", "pyproject.toml", "go.mod", "Cargo.toml", "pom.xml", "build.gradle", "Gemfile", "composer.json"];

/** Markdown docs worth reading besides the README: root and docs/ .md files, skipping boilerplate. Max 4. */
export function pickDocs(paths: string[]) {
  // AI-tool instruction files (AGENTS.md, CLAUDE.md...) say how to code in the repo, not what the project does.
  const skip = /^(docs\/)?(readme|license|licence|code_of_conduct|contributing|security|changelog|\.github|agents|claude|gemini|copilot|cursor)/i;
  return paths.filter(p => /\.mdx?$/i.test(p) && !skip.test(p) && (!p.includes("/") || /^docs\/[^/]+$/i.test(p))).slice(0, 4);
}

/** The stack a repo really uses: dependency names from package.json, otherwise the manifest text itself (trimmed). */
export function stackFrom(file: string, text: string) {
  if (file === "package.json") {
    try {
      const p = JSON.parse(text) as { dependencies?: object; devDependencies?: object };
      const deps = [...Object.keys(p.dependencies ?? {}), ...Object.keys(p.devDependencies ?? {})];
      return deps.length ? `package.json dependencies: ${deps.slice(0, 60).join(", ")}` : "";
    } catch { return ""; }
  }
  return `${file}:\n${text.slice(0, 1500)}`;
}

/** Resume links for a repo: its live site (only a real http(s) homepage) first, then the repo. Full https URLs. */
export function projectLinks(fullName: string, homepage: string | null) {
  const links = [`https://github.com/${fullName}`];
  try {
    const u = homepage ? new URL(homepage) : null;
    if (u && /^https?:$/.test(u.protocol) && u.hostname.includes(".")) links.unshift(`https://${u.host}${u.pathname === "/" ? "" : u.pathname}`.slice(0, 200));
  } catch { /* not a URL: skip it */ }
  return links;
}

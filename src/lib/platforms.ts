// Connectors Joyou reads itself from public profiles (username only, no login, read-only).
// Each one returns a short summary (saved as a citable fact) and recent items for the AI.
export type Activity = { summary: string; items: string[] };
export type Platform = {
  id: string; name: string; label: string; placeholder: string; kind: "achievement" | "project" | "post";
  user: RegExp; fetch: (u: string) => Promise<Activity | null>;
};

const get = async (url: string, accept = "application/json") => {
  const r = await fetch(url, { headers: { Accept: accept, "User-Agent": "Joyou/1.0" }, cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(() => null);
  return r?.ok ? r : null;
};
const json = async (url: string) => (await get(url))?.json().catch(() => null);
const examples = (xs: string[]) => xs.slice(0, 3).map(x => `"${x}"`).join(", ");
const cut = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 500);

// LeetCode has no official API; this is the public profile data its own site uses. It may change without notice.
export async function fetchLeetcode(username: string): Promise<string | null> {
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST", cache: "no-store",
    headers: { "content-type": "application/json", Referer: `https://leetcode.com/u/${username}/` },
    body: JSON.stringify({
      query: "query($u:String!){matchedUser(username:$u){submitStats{acSubmissionNum{difficulty count}}} userContestRanking(username:$u){rating attendedContestsCount}}",
      variables: { u: username },
    }),
  }).catch(() => null);
  const data = res?.ok ? (await res.json().catch(() => null))?.data : null;
  const counts = data?.matchedUser?.submitStats?.acSubmissionNum as { difficulty: string; count: number }[] | undefined;
  if (!counts) return null;
  const n = (d: string) => counts.find(c => c.difficulty === d)?.count ?? 0;
  const contest = data.userContestRanking;
  return `Solved ${n("All")} LeetCode problems (${n("Easy")} easy, ${n("Medium")} medium, ${n("Hard")} hard)` +
    (contest?.attendedContestsCount ? `; contest rating ${Math.round(contest.rating)} over ${contest.attendedContestsCount} contests` : "") + ".";
}

export const PLATFORMS: Platform[] = [
  {
    id: "leetcode", name: "LeetCode", label: "LeetCode username", placeholder: "e.g. jayanthmurala1", kind: "achievement",
    user: /^[A-Za-z0-9_-]{1,40}$/,
    fetch: async u => { const s = await fetchLeetcode(u); return s ? { summary: s, items: [] } : null; },
  },
  {
    id: "gitlab", name: "GitLab", label: "GitLab username", placeholder: "e.g. jdoe", kind: "project",
    user: /^[A-Za-z0-9_.-]{1,60}$/,
    fetch: async u => {
      const users = await json(`https://gitlab.com/api/v4/users?username=${encodeURIComponent(u)}`);
      if (!Array.isArray(users) || !users[0]) return null;
      const projects = await json(`https://gitlab.com/api/v4/users/${users[0].id}/projects?order_by=last_activity_at&per_page=30`);
      const list = Array.isArray(projects) ? projects as { name: string; description: string | null; star_count: number; web_url: string }[] : [];
      return {
        summary: cut(`GitLab @${u}: ${list.length} public projects${list.length ? `, including ${examples(list.map(p => p.name))}` : ""}.`),
        items: list.map(p => `${p.name}: ${p.description?.trim() || "No description"} (${p.star_count} stars) ${p.web_url}`),
      };
    },
  },
  {
    id: "codeforces", name: "Codeforces", label: "Codeforces handle", placeholder: "e.g. tourist", kind: "achievement",
    user: /^[A-Za-z0-9_.-]{1,24}$/,
    fetch: async u => {
      const d = await json(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(u)}`);
      const p = d?.status === "OK" ? d.result?.[0] : null;
      if (!p) return null;
      return {
        summary: p.rating ? `Codeforces @${p.handle}: rating ${p.rating} (${p.rank}), max rating ${p.maxRating} (${p.maxRank}).` : `Codeforces @${p.handle}: no rated contests yet.`,
        items: [],
      };
    },
  },
  {
    id: "stackoverflow", name: "Stack Overflow", label: "Stack Overflow user ID (the number in your profile URL)", placeholder: "e.g. 22656", kind: "achievement",
    user: /^\d{1,12}$/,
    fetch: async id => {
      const d = await json(`https://api.stackexchange.com/2.3/users/${id}?site=stackoverflow`);
      const p = d?.items?.[0];
      if (!p) return null;
      const tags = await json(`https://api.stackexchange.com/2.3/users/${id}/top-tags?site=stackoverflow&pagesize=5`);
      const top = (tags?.items ?? []).map((t: { tag_name: string }) => t.tag_name) as string[];
      const b = p.badge_counts ?? {};
      return {
        summary: cut(`Stack Overflow (${p.display_name}): ${p.reputation} reputation, ${b.gold ?? 0} gold / ${b.silver ?? 0} silver / ${b.bronze ?? 0} bronze badges${top.length ? `; top tags: ${top.join(", ")}` : ""}.`),
        items: top.map(t => `Top tag: ${t}`),
      };
    },
  },
  {
    id: "devto", name: "Dev.to", label: "Dev.to username", placeholder: "e.g. ben", kind: "post",
    user: /^[A-Za-z0-9_]{1,40}$/,
    fetch: async u => {
      const list = await json(`https://dev.to/api/articles?username=${encodeURIComponent(u)}&per_page=30`);
      if (!Array.isArray(list) || !list.length) return null;
      const arts = list as { title: string; url: string; published_at: string; positive_reactions_count: number }[];
      return {
        summary: cut(`Dev.to @${u}: ${arts.length} published articles, including ${examples(arts.map(a => a.title))}.`),
        items: arts.map(a => `${a.title} (${a.published_at.slice(0, 10)}, ${a.positive_reactions_count} reactions) ${a.url}`),
      };
    },
  },
  {
    id: "huggingface", name: "Hugging Face", label: "Hugging Face username", placeholder: "e.g. julien-c", kind: "project",
    user: /^[A-Za-z0-9_.-]{1,60}$/,
    fetch: async u => {
      const [models, spaces] = await Promise.all([
        json(`https://huggingface.co/api/models?author=${encodeURIComponent(u)}&limit=30&sort=downloads`),
        json(`https://huggingface.co/api/spaces?author=${encodeURIComponent(u)}&limit=30`),
      ]);
      const m = (Array.isArray(models) ? models : []) as { id: string; downloads?: number; likes?: number }[];
      const sp = (Array.isArray(spaces) ? spaces : []) as { id: string; likes?: number }[];
      if (!m.length && !sp.length) return null;
      return {
        summary: cut(`Hugging Face @${u}: ${m.length} public models and ${sp.length} Spaces${m.length ? `, including ${examples(m.map(x => x.id.split("/")[1]))}` : ""}.`),
        items: [...m.map(x => `Model ${x.id} (${x.downloads ?? 0} downloads, ${x.likes ?? 0} likes)`), ...sp.map(x => `Space ${x.id} (${x.likes ?? 0} likes)`)],
      };
    },
  },
  {
    id: "npm", name: "npm", label: "npm username", placeholder: "e.g. sindresorhus", kind: "project",
    user: /^[a-z0-9_.-]{1,214}$/,
    fetch: async u => {
      const d = await json(`https://registry.npmjs.org/-/v1/search?text=maintainer:${encodeURIComponent(u)}&size=30`);
      const pk = ((d?.objects ?? []) as { package: { name: string; description?: string }; downloads?: { monthly?: number } }[]);
      if (!pk.length) return null;
      return {
        summary: cut(`npm @${u}: maintains ${pk.length}${pk.length === 30 ? "+" : ""} published packages, including ${examples(pk.map(x => x.package.name))}.`),
        items: pk.map(x => `${x.package.name}: ${x.package.description ?? ""} (${x.downloads?.monthly ?? 0} downloads/month)`),
      };
    },
  },
];

export const platformById = (id: string) => PLATFORMS.find(p => p.id === id);

// Accept a pasted profile URL as well as a bare username: keep the last path segment, drop a leading "@".
export const cleanUsername = (raw: string) => raw.trim().replace(/\/+$/, "").split("/").pop()!.replace(/^@/, "");

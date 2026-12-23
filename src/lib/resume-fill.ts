import { span, type CvT } from "./cv.ts";
import type { ResumeInputT } from "./resume.ts";

// The AI writes only the words (headline, summary, skills, bullets). Who/where/when comes from the user's record:
// role titles, companies, dates, locations, education, project names and every link. So none of it can be invented.

type Exp = CvT["experience"][number];
type Proj = CvT["projects"][number];

export function fillIdentity(r: ResumeInputT, cv: CvT, refOf: (factId: string) => string | undefined) {
  const exp = new Map<string, Exp>(cv.experience.map(e => [`exp:${e.id}`, e]));
  const proj = new Map<string, Proj>(cv.projects.map(p => [`proj:${p.id}`, p]));
  const problems: string[] = [];

  const experience = r.experience.map(e => {
    const x = e.fact_id ? exp.get(refOf(e.fact_id) ?? "") : undefined;
    if (!x) {
      problems.push(`Experience entry "${e.title || e.fact_id || "?"}" must set fact_id to that role's work-experience fact from get_profile (kind "experience"). Joyou fills the title, company, dates and location from it. If the role isn't in get_profile, tell the user to add it in Joyou; don't write it yourself.`);
      return { ...e, link: "" };
    }
    const where = [x.location, x.type !== "Full-time" ? x.type : ""].filter(Boolean).join(", ");
    return { ...e, title: x.title, org: x.company, when: span(x.start, x.end, x.current), where, link: x.link };
  });

  // A project whose bullets cite the user's own project record takes its name and Live/GitHub links from it.
  const projects = r.projects.map(p => {
    const x = p.bullets.map(b => proj.get(refOf(b.fact_id) ?? "")).find(Boolean);
    return x ? { name: x.name, links: [x.live, x.github].filter(Boolean) } : null;
  });

  const education = cv.education.map(e => ({
    school: e.school, degree: [e.degree, e.field].filter(Boolean).join(" in "), when: span(e.start, e.end), grade: e.grade,
  }));
  return { experience, projects, education, problems };
}

import type { Custom, TemplateId } from "./templates.ts";
export type { TemplateId };

// A job as the app uses it (it comes from the Joyou Jobs service; a saved resume keeps its own copy).
export type Job = {
  id: string; title: string; company: string; job_url: string; location: string;
  workplace: "Onsite" | "Hybrid" | "Remote"; employment_type: string;
  experience_min_years: number; experience_max_years: number; posted_date: string;
  sponsors_visa: boolean | null; salary: string | null; description: string;
};

export type Bullet = { text: string; factId?: string; link?: string }; // link: certificate / profile, from the cited fact
export type Resume = {
  id: string; jobId: string; templateId: TemplateId;
  name: string; headline: string; contact: string[]; summary: string;
  skills: { label: string; items: string }[];
  experience: { title: string; org: string; when: string; where: string; bullets: Bullet[]; link?: string }[];
  projects: { name: string; tech: string; bullets: Bullet[]; links?: string[] }[]; // links: repo / live site, from GitHub facts
  education: { school: string; degree: string; when: string; grade?: string }[];
  achievements?: Bullet[];
  custom?: Custom; // settings when templateId is "custom"
  extraSections?: { title: string; bullets: Bullet[] }[]; // user-defined sections, filled by the AI
};

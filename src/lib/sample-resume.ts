import type { Resume } from "./types.ts";

/** Shown in the template previews until the user has a saved resume. All details are invented. */
export const sampleResume: Resume = {
  id: "sample", jobId: "sample",
  templateId: "classic",
  name: "Asha Rao", headline: "Software Engineer | B.Tech Computer Science, 2026",
  contact: ["Bengaluru, Karnataka", "+91 98765 43210", "asha.rao@example.com", "github.com/your-name", "linkedin.com/in/your-name"],
  summary: "Computer science graduate who builds and ships full-stack web apps. Built a 40-endpoint task API and an internal dashboard used by 3 teams during an internship.",
  skills: [
    { label: "Languages", items: "TypeScript, JavaScript, Python, SQL" },
    { label: "Frameworks", items: "React, Node.js, Express" },
    { label: "Tools", items: "MongoDB, Git, REST APIs" },
  ],
  experience: [{
    title: "Software Engineering Intern", org: "Acme Corp", when: "Jun 2025 - Aug 2025", where: "Bengaluru",
    bullets: [
      { text: "Built an internal metrics dashboard in React used daily by 3 product teams.", factId: "f5" },
      { text: "Wrote REST endpoints in Node.js that cut report load time from 9s to 2s.", factId: "f5" },
    ],
  }],
  projects: [
    { name: "taskflow-api", tech: "TypeScript, Express, MongoDB", bullets: [{ text: "Designed a REST API with 40 endpoints for team task tracking, with role-based access.", factId: "f1" }] },
    { name: "weather-cli", tech: "Python", bullets: [{ text: "Shipped a command-line weather tool that reached 120 GitHub stars.", factId: "f2" }] },
  ],
  education: [{ school: "Demo Institute of Technology", degree: "B.Tech Computer Science", when: "2022 - 2026" }],
};

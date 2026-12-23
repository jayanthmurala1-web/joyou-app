import { z } from "zod";

// Country-neutral: "where you apply" is the country of the job, so these work for India and anywhere else.
export const WORK_AUTH = ["Citizen of the country I'm applying in", "Permanent resident / long-term visa", "Authorized, no sponsorship needed", "Will need visa sponsorship"] as const;
const LEGACY_AUTH: Record<string, (typeof WORK_AUTH)[number]> = { "US citizen": WORK_AUTH[0], "Green card holder": WORK_AUTH[1] }; // saved before the options were country-neutral
/** Maps an old saved value to its new label; anything else is returned unchanged. */
export const normalizeWorkAuth = (v: unknown) => (typeof v === "string" && LEGACY_AUTH[v]) || v;
export const LEVELS = ["Entry level (0-2 yrs)", "Mid (3-5 yrs)", "Senior (6+ yrs)"] as const;
/** Job levels to search for someone at this level, when nobody asked for specific ones. Jobs that state no level count as mid. */
export const levelsFor = (level: unknown): ("entry" | "mid" | "senior")[] | undefined =>
  level === LEVELS[0] ? ["entry", "mid"] : level === LEVELS[1] ? ["mid", "senior"] : undefined;
export const WORKPLACES = ["Remote", "Hybrid", "Onsite"] as const;

const text = (max: number) => z.string().trim().max(max);

// What onboarding collects. Deliberately no photo, age, gender, race or SSN.
export const Profile = z.object({
  name: text(100).min(1),
  phone: text(30),
  city: text(80).min(1),
  region: text(80), // state / province, any country
  country: text(60).min(1, "Add your country"),
  workAuth: z.preprocess(normalizeWorkAuth, z.enum(WORK_AUTH)),
  targetRoles: text(200).min(1),
  level: z.enum(LEVELS),
  workplaces: z.array(z.enum(WORKPLACES)).min(1, "Pick at least one workplace"),
  relocate: z.boolean(),
  minSalary: text(30),
  school: text(150),
  degree: text(150),
  graduation: z.string().regex(/^(\d{4}-\d{2})?$/, "Pick a month"),
  gpa: text(10),
}).strict();
export type ProfileT = z.infer<typeof Profile>;

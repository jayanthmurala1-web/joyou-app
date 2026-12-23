import type { Job } from "@/lib/types";
import { Badge } from "./ui";

export const years = (j: Job) => (j.experience_max_years === 0 ? "No experience" : `${j.experience_min_years}-${j.experience_max_years} yrs`);
export const visa = (j: Job) =>
  j.sponsors_visa === true ? <Badge tone="green">Sponsors visa</Badge> : j.sponsors_visa === false ? <Badge tone="red">No sponsorship</Badge> : null; // not stated: nothing to show

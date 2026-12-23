import { z } from "zod";

// Fail fast on missing config instead of breaking silently later.
const Env = z.object({
  MONGODB_URI: z.string().min(1),
  TOKEN_ENC_KEY: z.string().min(1),
  APP_URL: z.string().url(),
  // Where the Joyou Jobs service lives, e.g. http://localhost:8787 while developing.
  JOBS_API_URL: z.string().url().transform(u => u.replace(/\/+$/, "")),
  // Not here: CLERK_WEBHOOK_SIGNING_SECRET. Only the webhook route needs it (and it can only be created after the first
  // deploy), so that route refuses requests without it instead of the whole app refusing to build.
});
const parsed = Env.safeParse(process.env);
if (!parsed.success) throw new Error(`Missing or invalid env vars: ${parsed.error.issues.map(i => i.path.join(".")).join(", ")}`);
export const env = parsed.data;

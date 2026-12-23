// Run the API on this computer: npm run dev   (needs MONGODB_URI)
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { mongoRepo } from "./repo.ts";

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: createApp(mongoRepo).fetch, port });
console.log(`Joyou Jobs API on http://localhost:${port}  (try /health and /v1/jobs)`);

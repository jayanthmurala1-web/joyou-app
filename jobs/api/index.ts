// Vercel entry point. Not yet deployed or tested on Vercel; locally the same app runs with src/api/dev.ts.
import { createApp } from "../src/api/app.ts";
import { mongoRepo } from "../src/api/repo.ts";

const app = createApp(mongoRepo);
export const GET = (req: Request) => app.fetch(req);

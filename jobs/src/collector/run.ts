// Collect jobs now: npm run collect   (needs MONGODB_URI; optional MONGODB_DB, COLLECT_COUNTRIES=IN,US)
// Run on a schedule by .github/workflows/collect.yml. Exits non-zero when a run looks broken, so the schedule emails you.
import { closeDb, getDb } from "../shared/db.ts";
import { collect, ensureJobIndexes } from "./collector.ts";

const countries = (process.env.COLLECT_COUNTRIES || "IN").split(",").map(s => s.trim().toUpperCase()).filter((c): c is "IN" | "US" => c === "IN" || c === "US");
if (!countries.length) throw new Error("COLLECT_COUNTRIES must include IN and/or US");

const db = await getDb();
await ensureJobIndexes(db);
const s = await collect(db, { countries });
const open = await db.collection("jobs").countDocuments({ open: true });
// The API's /health shows this, so a stalled collector is visible from outside.
await db.collection("runs").insertOne({ at: new Date(), countries, ...s, open });
console.log(`countries ${countries.join(",")} | boards ${s.boards} | seen ${s.seen} | kept ${s.kept} | closed ${s.closed} | ${Math.round(s.ms / 1000)}s | open now ${open}`);
if (s.failed.length) console.log(`failed boards (${s.failed.length}):`, s.failed.map(f => `${f.board} (${f.error})`).join(", "));
await closeDb();

// A run is broken when nothing was kept, or when many boards failed (the network or a platform is down).
if (s.kept === 0 || s.failed.length > s.boards * 0.25) { console.error("Run looks broken."); process.exit(1); }

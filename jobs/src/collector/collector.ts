import type { AnyBulkWriteOperation, Db } from "mongodb";
import { BOARDS, type Board } from "../shared/job-sources.ts";
import { htmlToText, normalize, type CollectedJob, type RawJob } from "../shared/jobs-parse.ts";

// Collects tech jobs (all levels) from companies' official job-board APIs.
// "Verified open" = the job is on the company's live board at checkedAt. A job that disappears from a board
// that loaded successfully is marked closed. A board that fails to load is left untouched (never false-closed).

const getJson = async (url: string) => {
  const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Joyou job collector" }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};

type GhJob = { id: number; title: string; location?: { name?: string }; absolute_url: string; first_published?: string; updated_at?: string; content?: string; offices?: { name: string }[] };
type LvJob = { id: string; text: string; categories?: { location?: string; commitment?: string; allLocations?: string[] }; hostedUrl: string; createdAt?: number; country?: string; workplaceType?: string; descriptionPlain?: string; additionalPlain?: string; lists?: { text: string; content: string }[]; salaryRange?: { min: number; max: number; currency: string; interval: string } };
type AbJob = { id: string; title: string; location?: string; isRemote?: boolean | null; isListed?: boolean; workplaceType?: string | null; employmentType?: string; jobUrl: string; publishedAt?: string; descriptionPlain?: string; address?: { postalAddress?: { addressCountry?: string } }; secondaryLocations?: { location?: string; address?: { postalAddress?: { addressCountry?: string } } }[]; compensation?: { compensationTierSummary?: string } };

export async function fetchBoard(b: Board): Promise<RawJob[]> {
  const base = { source: b.source, token: b.token, company: b.company };
  if (b.source === "greenhouse") {
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${b.token}/jobs?content=true`);
    return (d.jobs as GhJob[]).map(j => ({
      ...base, externalId: String(j.id), title: j.title, location: j.location?.name ?? "", countries: [],
      workplace: null, employment: null, description: htmlToText(j.content ?? ""), url: j.absolute_url,
      postedAt: j.first_published ?? j.updated_at ?? null, salaryText: null,
    }));
  }
  if (b.source === "lever") {
    const d = (await getJson(`https://api.lever.co/v0/postings/${b.token}?mode=json`)) as LvJob[];
    return d.map(j => ({
      ...base, externalId: j.id, title: j.text, location: j.categories?.allLocations?.join(" / ") || j.categories?.location || "",
      countries: j.country ? [j.country] : [], workplace: j.workplaceType, employment: j.categories?.commitment,
      description: [j.descriptionPlain, ...(j.lists ?? []).map(l => `${l.text}\n${htmlToText(l.content)}`), j.additionalPlain].filter(Boolean).join("\n\n"),
      url: j.hostedUrl, postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
      salaryText: j.salaryRange && j.salaryRange.currency === "USD" && j.salaryRange.interval?.includes("year")
        ? `$${Math.round(j.salaryRange.min / 1000)}K - $${Math.round(j.salaryRange.max / 1000)}K` : null,
    }));
  }
  const d = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${b.token}?includeCompensation=true`);
  return (d.jobs as AbJob[]).filter(j => j.isListed !== false).map(j => {
    const countries = [j.address?.postalAddress?.addressCountry, ...(j.secondaryLocations ?? []).map(s => s.address?.postalAddress?.addressCountry)].filter((c): c is string => !!c);
    return {
      ...base, externalId: j.id, title: j.title, location: [j.location, ...(j.secondaryLocations ?? []).map(s => s.location)].filter(Boolean).join(" / "),
      countries, workplace: j.workplaceType ?? (j.isRemote ? "remote" : null), employment: j.employmentType,
      description: j.descriptionPlain ?? "", url: j.jobUrl, postedAt: j.publishedAt ?? null, salaryText: j.compensation?.compensationTierSummary ?? null,
    };
  });
}

export type CollectSummary = { boards: number; failed: { board: string; error: string }[]; seen: number; kept: number; closed: number; ms: number };

/** Collect from all boards (or one shard of them, so each run stays short). */
export async function collect(db: Db, opts: { shard?: number; of?: number; concurrency?: number; countries?: readonly ("US" | "IN")[] } = {}): Promise<CollectSummary> {
  const countries = opts.countries ?? (["IN", "US"] as const);
  const t0 = Date.now(), now = new Date();
  const of = opts.of ?? 1, shard = opts.shard ?? 0;
  const boards = BOARDS.filter((_, i) => i % of === shard);
  const jobs = db.collection<CollectedJob & { open: boolean; checkedAt: Date }>("jobs");
  const summary: CollectSummary = { boards: boards.length, failed: [], seen: 0, kept: 0, closed: 0, ms: 0 };
  const loaded: string[] = [];
  const seenKeys = new Set<string>(); // cross-board duplicates within this run: company + title + location

  let next = 0;
  const worker = async () => {
    while (next < boards.length) {
      const b = boards[next++];
      const key = `${b.source}:${b.token}`;
      try {
        const raws = await fetchBoard(b);
        summary.seen += raws.length;
        const ops: AnyBulkWriteOperation<CollectedJob & { open: boolean; checkedAt: Date }>[] = [];
        for (const raw of raws) {
          const j = normalize(raw, countries);
          if (!j) continue;
          const dup = `${j.company}|${j.title}|${j.location}`.toLowerCase();
          if (seenKeys.has(dup)) continue;
          seenKeys.add(dup);
          const { _id, ...fields } = j;
          ops.push({ updateOne: { filter: { _id }, update: { $set: { ...fields, open: true, checkedAt: now }, $setOnInsert: { firstSeenAt: now } as never, $unset: { closedAt: "" } as never }, upsert: true } });
        }
        if (ops.length) await jobs.bulkWrite(ops, { ordered: false });
        summary.kept += ops.length;
        loaded.push(key);
      } catch (e) {
        summary.failed.push({ board: key, error: String((e as Error).message ?? e).slice(0, 200) });
      }
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency ?? 6 }, worker));

  // Jobs from boards that loaded but weren't seen this run are gone from the company's site: closed.
  if (loaded.length) {
    const r = await jobs.updateMany({ board: { $in: loaded }, open: true, checkedAt: { $lt: now } }, { $set: { open: false, closedAt: now } as never });
    summary.closed = r.modifiedCount;
  }
  // Jobs for countries that are switched off are closed, not deleted (saved resumes may point at them). Untagged old jobs are US.
  const off = (["US", "IN"] as const).filter(c => !countries.includes(c));
  if (off.length === 1) {
    const r = await jobs.updateMany({ open: true, country: off[0] === "US" ? { $ne: "IN" } : "IN" } as never, { $set: { open: false, closedAt: now } as never });
    summary.closed += r.modifiedCount;
  }
  summary.ms = Date.now() - t0;
  return summary;
}

export const ensureJobIndexes = (db: Db) => Promise.all([
  db.collection("jobs").createIndex({ open: 1, country: 1, posted_date: -1, _id: -1 }), // the API's main listing
  db.collection("jobs").createIndex({ board: 1, open: 1 }),
]);

import { ApiError } from "@google/genai";
import { geminiKey } from "@/lib/ai-keys";
import { db } from "@/lib/db";
import { isBusy } from "@/lib/gemini-call";
import { Cv, type CvT } from "@/lib/cv";
import { saveCv } from "@/lib/cv-sync";
import { ResumeReadError, cleanSkills, extractResume, isPdf, pdfLinks, toCv } from "@/lib/resume-import";
import { currentUserId, unauthorized } from "@/lib/session";

export const maxDuration = 120;
const MAX_BYTES = 5 * 1024 * 1024;
const DAILY_LIMIT = 5;

// Upload a resume PDF -> facts. The file is never stored; only the extracted facts are.
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Choose a PDF file." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "PDF must be under 5 MB." }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  if (!isPdf(buf)) return Response.json({ error: "That isn't a PDF. Export your resume as PDF first." }, { status: 400 });

  const key = await geminiKey(userId);
  if (!key) return Response.json({ error: "Reading a PDF needs a Gemini key. Add one in Settings (Google AI Studio gives free ones), or type your details in." }, { status: 503 });

  // Each import is a paid AI call: cap it per user per day.
  const d = await db();
  const today = new Date().toISOString().slice(0, 10);
  const quota = await d.collection("users").updateOne(
    { _id: userId, $or: [{ "resumeImports.day": { $ne: today } }, { "resumeImports.count": { $lt: DAILY_LIMIT } }] },
    [{ $set: { resumeImports: { day: today, count: { $cond: [{ $eq: ["$resumeImports.day", today] }, { $add: ["$resumeImports.count", 1] }, 1] } } } }],
  );
  if (!quota.modifiedCount) return Response.json({ error: `You can import ${DAILY_LIMIT} resumes a day. Try again tomorrow.` }, { status: 429 });

  let extracted;
  try {
    extracted = await extractResume(buf.toString("base64"), pdfLinks(buf), key);
  } catch (e) {
    if (e instanceof ResumeReadError) return Response.json({ error: e.message }, { status: 422 });
    if (e instanceof ApiError && [400, 401, 403].includes(e.status)) return Response.json({ error: "Gemini rejected the key or the file. Check your Gemini key in Settings, then try again." }, { status: 422 });
    if (isBusy(e) || e instanceof ApiError || e instanceof SyntaxError) return Response.json({ error: "The resume reader is busy. Try again in a minute." }, { status: 503 });
    throw e;
  }

  const now = new Date();
  const user = await d.collection("users").findOne({ _id: userId }, { projection: { profile: 1, cv: 1 } });

  // Career record: fill only sections the user hasn't filled; never overwrite what they typed.
  const mine = Cv.parse(user?.cv ?? {}), read = toCv(extracted);
  const pick = <K extends "education" | "experience" | "projects" | "achievements">(k: K) => (mine[k].length ? mine[k] : read[k]);
  const link = (k: keyof CvT["links"]) => mine.links[k] || read.links[k];
  const cv: CvT = { links: { linkedin: link("linkedin"), github: link("github"), portfolio: link("portfolio") },
    education: pick("education"), experience: pick("experience"), projects: pick("projects"), achievements: pick("achievements") };
  await saveCv(userId, cv);

  // Skills become skill facts. Re-upload replaces earlier ones, but never facts the user edited by hand.
  const facts = d.collection("facts");
  await facts.deleteMany({ userId, "source.type": "resume_upload", editedByUser: false });
  const existing = new Set((await facts.find({ userId, kind: "skill" }, { projection: { text: 1 } }).toArray()).map(f => String(f.text).toLowerCase()));
  const skills = cleanSkills(extracted.skills).filter(k => !existing.has(k.toLowerCase()));
  if (skills.length) await facts.insertMany(skills.map(text => ({ userId, kind: "skill", text, source: { type: "resume_upload", ref: file.name.slice(0, 100) }, editedByUser: false, createdAt: now, updatedAt: now })));

  // Fill only empty profile fields.
  const c = extracted.contact, set: Record<string, unknown> = {};
  for (const [k, max] of [["phone", 30], ["city", 80], ["region", 80], ["country", 60]] as const)
    if (!user?.profile?.[k] && c[k]?.trim()) set[`profile.${k}`] = c[k].trim().slice(0, max);
  set.links = [cv.links.linkedin, cv.links.github, cv.links.portfolio].filter(Boolean);
  await d.collection("users").updateOne({ _id: userId }, { $set: set });

  const count = cv.education.length + cv.experience.length + cv.projects.length + cv.achievements.length;
  return Response.json({ imported: count + skills.length, cv, contact: { phone: c.phone, city: c.city, region: c.region, country: c.country } });
}

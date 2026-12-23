import { randomUUID } from "node:crypto";
import type { ObjectId } from "mongodb";
import type { BrowserContext, Page } from "playwright-core";
import { db } from "./db";
import { setStatus } from "./applications";
import { checkUrl, clickCategory, filledFields, hideSecrets, isConsentClick, isFinalClick, isSecretField, type El } from "./browser-rules";
import { env } from "./env";
import { decrypt, encrypt } from "./oauth-core";
import { logAction, permsFor } from "./permissions";
import { signPrint } from "./print-token";
import { resumeForJob } from "./resumes";
import { READ_ONLY, allowed, type Category } from "./tool-filter";

// Remote browser: Browserbase runs Chrome in the cloud (never on Vercel). The user watches and logs in through the
// live view; their AI drives it through Joyou's MCP tools. Reading is free; typing/clicking need "write" permission,
// and submit/apply/pay clicks need "send". Passwords and card fields are never typed by the AI.
// Application tabs (one per job) are stricter: the AI fills and attaches the resume, but never presses Submit.
const API = "https://api.browserbase.com/v1";
const MINUTES = 15;
const MAX_TABS = 5;
export const PERM_KEY = "browser";
export const BUSY = "Your browser is already starting. Wait a few seconds.";
export const browserReady = () => !!(process.env.BROWSERBASE_API_KEY && process.env.BROWSERBASE_PROJECT_ID);

export type Tab = { id: string; targetId: string; jobId: string; company: string; title: string; status: "filling" | "ready"; filled?: { label: string; value: string }[]; note?: string; openedAt: Date };

const bb = async (path: string, init?: RequestInit) => {
  const res = await fetch(`${API}${path}`, { ...init, headers: { "X-BB-API-Key": process.env.BROWSERBASE_API_KEY!, "content-type": "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Browser service error (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return res.json();
};
const col = async () => (await db()).collection("browser_sessions");

async function active(userId: ObjectId) {
  const s = await (await col()).findOne({ userId });
  if (!s?.endsAt || s.endsAt < new Date()) return null;
  return s;
}

type Debug = { debuggerFullscreenUrl: string; pages?: { id: string; debuggerFullscreenUrl: string }[] };
const debug = async (bbId: string): Promise<Debug> => bb(`/sessions/${bbId}/debug`);

/** Start (or reuse) this user's browser. Returns the live-view URL. */
export async function startBrowser(userId: ObjectId) {
  const existing = await active(userId);
  if (existing) return { liveUrl: (await debug(existing.bbId)).debuggerFullscreenUrl, endsAt: existing.endsAt as Date };
  // Claim the start atomically: a second concurrent start hits the unique userId index and gets BUSY.
  try {
    await (await col()).updateOne({ userId, startingUntil: { $not: { $gt: new Date() } } }, { $set: { startingUntil: new Date(Date.now() + 60_000) } }, { upsert: true });
  } catch { throw new Error(BUSY); }
  // shortcut: keepAlive so the session survives between AI tool calls; needs a Browserbase plan that allows it.
  const s = await bb("/sessions", { method: "POST", body: JSON.stringify({ projectId: process.env.BROWSERBASE_PROJECT_ID, keepAlive: true, timeout: MINUTES * 60 }) });
  const endsAt = new Date(Date.now() + MINUTES * 60_000);
  await (await col()).updateOne({ userId }, { $set: { bbId: s.id, connectEnc: encrypt(s.connectUrl), endsAt, startedAt: new Date(), tabs: [] }, $unset: { startingUntil: "" } }, { upsert: true });
  return { liveUrl: (await debug(s.id)).debuggerFullscreenUrl, endsAt };
}

/** withUrl=false skips the Browserbase call (used by the page's polling). Tabs carry their own live-view URL when withUrl. */
export async function browserStatus(userId: ObjectId, withUrl = true) {
  const s = await active(userId);
  if (!s) return { on: false };
  const dbg = withUrl ? await debug(s.bbId).catch(() => null) : null;
  const urls = new Map((dbg?.pages ?? []).map(p => [p.id, p.debuggerFullscreenUrl]));
  const tabs = ((s.tabs ?? []) as Tab[]).map(({ targetId, ...t }) => ({ ...t, liveUrl: urls.get(targetId) ?? null }));
  return { on: true, liveUrl: dbg?.debuggerFullscreenUrl ?? null, endsAt: s.endsAt as Date, tabs };
}

export async function stopBrowser(userId: ObjectId) {
  const s = await (await col()).findOneAndDelete({ userId });
  if (s) await bb(`/sessions/${s.bbId}`, { method: "POST", body: JSON.stringify({ projectId: process.env.BROWSERBASE_PROJECT_ID, status: "REQUEST_RELEASE" }) }).catch(() => {});
}

// Attach to the user's live browser for one action, then detach (the session keeps running).
async function withBrowser<T>(userId: ObjectId, fn: (ctx: BrowserContext, tabs: Tab[]) => Promise<T>): Promise<T> {
  const s = await active(userId);
  if (!s) throw new Error("The browser isn't open. Ask the user to click Start on Joyou's Browser page.");
  // Loaded only when a browser tool runs, so a Playwright problem can't take down /api/mcp.
  const { chromium } = await import("playwright-core");
  const browser = await chromium.connectOverCDP(decrypt(s.connectEnc), { timeout: 20_000 });
  try {
    return await fn(browser.contexts()[0], (s.tabs ?? []) as Tab[]);
  } finally {
    await browser.close().catch(() => {}); // disconnects only; keepAlive keeps the session
  }
}

// A tab's id in Chrome (equals the page id Browserbase lists for the live view).
async function targetOf(ctx: BrowserContext, page: Page) {
  const c = await ctx.newCDPSession(page);
  try { return (await c.send("Target.getTargetInfo")).targetInfo.targetId as string; } finally { await c.detach().catch(() => {}); }
}

/** Run fn on one page. With tabId: that application tab. Without: the newest page (plus its application tab, if it is one). */
async function withPage<T>(userId: ObjectId, fn: (p: Page, tab: Tab | undefined, ctx: BrowserContext) => Promise<T>, tabId?: string): Promise<T> {
  return withBrowser(userId, async (ctx, tabs) => {
    let page: Page | undefined, tab: Tab | undefined;
    if (tabId) {
      tab = tabs.find(t => t.id === tabId);
      if (!tab) throw new Error(`No application tab "${tabId}". Call browser_tabs to see the open ones.`);
      for (const p of ctx.pages()) if ((await targetOf(ctx, p)) === tab.targetId) { page = p; break; }
      if (!page) throw new Error("That tab was closed in the browser. Ask the user to discard it on Joyou's Browser page and open the application again.");
    } else {
      page = ctx.pages().at(-1) ?? (await ctx.newPage());
      if (tabs.length) { const id = await targetOf(ctx, page); tab = tabs.find(t => t.targetId === id); }
    }
    return fn(page, tab, ctx);
  });
}

// Number every visible control so the AI can say "click 12" instead of guessing selectors.
// File inputs are listed even when hidden (most sites hide them behind an "Attach" button). Each field reports what it holds now.
async function snapshot(page: Page) {
  const els: El[] = await page.evaluate(() => {
    const out: { ref: number; tag: string; type: string; text: string; label?: string; value?: string; checked?: boolean }[] = [];
    document.querySelectorAll("[data-joyou-ref]").forEach(e => e.removeAttribute("data-joyou-ref"));
    const nodes = document.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=checkbox],[role=radio],[role=option]");
    nodes.forEach(n => {
      const e = n as HTMLElement, r = e.getBoundingClientRect(), i = e as HTMLInputElement;
      const file = i.type === "file";
      if ((!file && (!r.width || !r.height)) || getComputedStyle(e).visibility === "hidden" || out.length >= 150) return;
      const id = !e.id ? null : document.querySelector(`label[for="${CSS.escape(e.id)}"]`);
      const labelText = id?.textContent ?? e.closest("label")?.textContent;
      // text feeds the safety rules, so it keeps every hint (name, placeholder...); label is the short human name shown to the user.
      // No helper functions in here: this code is serialized into the page, where a compiler's wrapper helpers don't exist.
      const text = [e.getAttribute("aria-label"), labelText, i.placeholder, i.name, e.innerText, i.type === "submit" ? i.value : ""].filter(Boolean).join(" ").replace(/\s+/g, " ").trim().slice(0, 100);
      const label = (e.getAttribute("aria-label") || labelText || i.placeholder || i.name || "").replace(/\s+/g, " ").trim().slice(0, 100);
      const field = ["INPUT", "TEXTAREA", "SELECT"].includes(e.tagName), toggle = i.type === "checkbox" || i.type === "radio";
      const value = !field || toggle ? undefined
        : e.tagName === "SELECT" ? ((e as HTMLSelectElement).value ? (e as HTMLSelectElement).selectedOptions[0]?.text : "") // still on its placeholder = empty
        : file ? Array.from(i.files ?? []).map(f => f.name).join(", ") : i.value;
      e.setAttribute("data-joyou-ref", String(out.length + 1));
      out.push({ ref: out.length + 1, tag: e.tagName.toLowerCase(), type: (i.type || e.getAttribute("role") || "").toLowerCase(), text, ...(field && label && { label }),...(value !== undefined && { value: value.slice(0, 200) }), ...(toggle && { checked: i.checked }) });
    });
    return out;
  });
  const text = (await page.evaluate(() => document.body?.innerText ?? "")).replace(/\n{3,}/g, "\n\n").slice(0, 8000);
  return { url: page.url(), title: await page.title(), text, elements: hideSecrets(els) };
}

async function gate(userId: ObjectId, tool: string, category: Category) {
  if (!allowed(category, { ...READ_ONLY, ...(await permsFor(userId, PERM_KEY)) }))
    throw new Error(`Not allowed: this needs "${category}" permission for the Browser. The user can turn it on in Joyou Settings -> AI permissions, or do this step themselves in the live view.`);
  return (ok: boolean) => logAction(userId, "Browser", tool, category, ok);
}

export const browserOpen = (userId: ObjectId, url: string, tabId?: string) => withPage(userId, async p => {
  await p.goto(checkUrl(url), { waitUntil: "domcontentloaded", timeout: 30_000 });
  return snapshot(p);
}, tabId);

export const browserRead = (userId: ObjectId, tabId?: string) => withPage(userId, snapshot, tabId);

async function find(p: Page, ref: number) {
  const els = await snapshot(p);
  const el = els.elements.find(e => e.ref === ref);
  if (!el) throw new Error(`No element ${ref} on this page. Call browser_read for fresh numbers.`);
  return el;
}

export const browserType = (userId: ObjectId, ref: number, text: string, tabId?: string) => withPage(userId, async p => {
  const el = await find(p, ref);
  if (isSecretField(el)) throw new Error("Joyou never lets the AI type passwords, card numbers or codes. Ask the user to type it in the live view.");
  const log = await gate(userId, "type", "write");
  const loc = p.locator(`[data-joyou-ref="${ref}"]`);
  // Dropdowns are chosen by their visible text (or value); everything else is typed.
  const act = el.tag === "select"
    ? loc.selectOption({ label: text }, { timeout: 5_000 }).catch(() => loc.selectOption(text, { timeout: 5_000 })).catch(() => { throw new Error(`No option "${text.slice(0, 40)}" in this dropdown. Pick one of its listed options.`); })
    : loc.fill(text, { timeout: 10_000 });
  await act.then(() => log(true), e => { log(false); throw e; });
  return snapshot(p);
}, tabId);

export const browserClick = (userId: ObjectId, ref: number, tabId?: string) => withPage(userId, async (p, tab) => {
  const el = await find(p, ref);
  if (tab && isFinalClick(el)) throw new Error(`Joyou never presses "${el.text.slice(0, 40)}" in an application tab: the user does that. Call browser_mark_ready so they can check the form and press it themselves.`);
  if (tab && isConsentClick(el)) throw new Error(`"${el.label || el.text.slice(0, 40)}" is a consent or agreement the user gives: leave it unticked and tell them in browser_mark_ready's note.`);
  const log = await gate(userId, `click "${el.text.slice(0, 40)}"`, clickCategory(el));
  await p.locator(`[data-joyou-ref="${ref}"]`).click({ timeout: 10_000 }).then(() => log(true), e => { log(false); throw e; });
  await p.waitForLoadState("domcontentloaded", { timeout: 15_000 }).catch(() => {});
  return snapshot(p);
}, tabId);

/** Open one job's application form in its own tab, labelled with the job. Never submits. */
export async function browserOpenApplication(userId: ObjectId, jobId: string, url: string) {
  const checked = checkUrl(url);
  const d = await db();
  const r = await d.collection("resumes").findOne({ userId, jobId }, { projection: { "job.title": 1, "job.company": 1 } });
  const j = r?.job as { title: string; company: string } | undefined;
  if (!j) throw new Error("That job isn't on the user's shortlist with a saved resume. Save a resume for it first.");
  return withBrowser(userId, async (ctx, tabs) => {
    const same = tabs.find(t => t.jobId === jobId);
    if (same) throw new Error(`This job is already open as tab "${same.id}". Use that tab.`);
    if (tabs.length >= MAX_TABS) throw new Error(`There are already ${MAX_TABS} application tabs. Ask the user to submit or discard one first.`);
    const page = await ctx.newPage();
    const tab: Tab = { id: randomUUID().slice(0, 8), targetId: await targetOf(ctx, page), jobId, company: String(j.company), title: String(j.title), status: "filling", openedAt: new Date() };
    // Recorded before loading, so the user sees the tab on the Browser page straight away.
    const pushed = await (await col()).updateOne({ userId, "tabs.jobId": { $ne: jobId } }, { $push: { tabs: tab } as never });
    if (!pushed.modifiedCount) { await page.close().catch(() => {}); throw new Error("This job is already open in another tab."); }
    try {
      await page.goto(checked, { waitUntil: "domcontentloaded", timeout: 30_000 });
    } catch (e) {
      await (await col()).updateOne({ userId }, { $pull: { tabs: { id: tab.id } } as never });
      await page.close().catch(() => {});
      throw e;
    }
    return { tab: tab.id, ...(await snapshot(page)) };
  });
}

// The user's saved resume for this job, printed to PDF by the remote browser itself: it opens Joyou's print page through
// a signed 2-minute link (the remote browser isn't logged in), so no PDF server and no Chromium on Vercel.
async function resumePdf(ctx: BrowserContext, userId: ObjectId, jobId: string) {
  const { resume } = await resumeForJob(userId, jobId);
  if (!resume) throw new Error("No saved resume for this job.");
  const token = signPrint({ u: String(userId), j: jobId, e: Date.now() + 120_000 }, env.TOKEN_ENC_KEY);
  const page = await ctx.newPage();
  try {
    await page.goto(`${env.APP_URL}/print/resume?t=${token}`, { waitUntil: "load", timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    // The print CSS hides everything but the resume; if that ever breaks, fail loudly instead of attaching a blank page.
    await page.emulateMedia({ media: "print" });
    if (!(await page.locator("article").isVisible())) throw new Error("The resume didn't render for printing, so nothing was attached.");
    return { pdf: await page.pdf({ format: "A4", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" }, preferCSSPageSize: true }), name: `${resume.name.replace(/[^\w]+/g, "_")}_Resume.pdf` };
  } finally {
    await page.close().catch(() => {});
  }
}

/** Attach the job's resume to a file field in an application tab. */
export const browserUploadResume = (userId: ObjectId, ref: number, tabId?: string) => withPage(userId, async (p, tab, ctx) => {
  if (!tab) throw new Error("Open the application with browser_open_application first: Joyou must know which job's resume to attach.");
  const log = await gate(userId, "attach resume", "write");
  const el = await find(p, ref);
  if (el.type !== "file") throw new Error(`Element ${ref} isn't a file upload field. Look for an element with type "file" in browser_read.`);
  const { pdf, name } = await resumePdf(ctx, userId, tab.jobId);
  await p.locator(`[data-joyou-ref="${ref}"]`).setInputFiles({ name, mimeType: "application/pdf", buffer: pdf }, { timeout: 15_000 }).then(() => log(true), e => { log(false); throw e; });
  return snapshot(p);
}, tabId);

/** The AI says the form is filled. Joyou records what the form really holds, for the user to check before pressing Submit. */
export const browserMarkReady = (userId: ObjectId, tabId: string, note?: string) => withPage(userId, async (p, tab) => {
  if (!tab) throw new Error("That isn't an application tab.");
  const filled = filledFields((await snapshot(p)).elements);
  await (await col()).updateOne({ userId, "tabs.id": tab.id }, { $set: { "tabs.$.status": "ready", "tabs.$.filled": filled, "tabs.$.note": (note ?? "").slice(0, 500) } });
  return { tab: tab.id, status: "ready", fields_filled: filled.length };
}, tabId);

export async function browserTabs(userId: ObjectId) {
  const s = await active(userId);
  return ((s?.tabs ?? []) as Tab[]).map(({ id, jobId, company, title, status }) => ({ tab: id, job_id: jobId, company, title, status }));
}

/** The user is done with a tab: submitted (tracker -> Applied) or discarded. Either way the tab is closed and removed. */
export async function finishTab(userId: ObjectId, tabId: string, outcome: "submitted" | "discard") {
  const s = await active(userId);
  const tab = ((s?.tabs ?? []) as Tab[]).find(t => t.id === tabId);
  if (!tab) return false;
  if (outcome === "submitted") await setStatus(userId, tab.jobId, { status: "Applied" });
  await (await col()).updateOne({ userId }, { $pull: { tabs: { id: tabId } } as never });
  await withBrowser(userId, async ctx => {
    for (const p of ctx.pages()) if ((await targetOf(ctx, p)) === tab.targetId) { await p.close(); return; }
  }).catch(() => {}); // already closed is fine
  return true;
}

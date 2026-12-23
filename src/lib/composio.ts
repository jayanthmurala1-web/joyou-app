import { Composio } from "@composio/core";
import type { ObjectId } from "mongodb";
import { COMPOSIO_APPS } from "./connectors";
import { APP_URL } from "./oauth";
import { allPerms, logAction } from "./permissions";
import { READ_ONLY, allowed, categorize, composioHints, type Category } from "./tool-filter";

// Joyou's own Composio project. Composio runs each app's login and keeps the tokens; Joyou stores nothing.
// Users are identified to Composio by Joyou's internal user id. The AI gets only the tools the user's
// per-app permissions allow (default: read only).
const g = globalThis as unknown as { _composio?: Composio; _cfg?: Map<string, string>; _tools?: Map<string, { at: number; tools: AppTool[] }> };
const client = () => (g._composio ??= new Composio({ apiKey: process.env.COMPOSIO_API_KEY }));
export const composioReady = () => !!process.env.COMPOSIO_API_KEY;
const knownApps = new Set(COMPOSIO_APPS.map(a => a.toolkit));

export type AppTool = { slug: string; toolkit: string; description: string; inputParameters: unknown; version: string; category: Category };

// One Composio-managed auth config per app (Composio's own approved OAuth app), created on first use.
async function authConfigId(toolkit: string) {
  g._cfg ??= new Map();
  if (g._cfg.has(toolkit)) return g._cfg.get(toolkit)!;
  const c = client();
  const existing = (await c.authConfigs.list({ toolkit })).items?.find(i => i.isComposioManaged);
  // shortcut: default scopes for each app (Gmail's may include send); Joyou only ever runs read-only tools.
  const id = existing?.id ?? (await c.authConfigs.create(toolkit, { type: "use_composio_managed_auth", name: `Joyou ${toolkit}` })).id;
  g._cfg.set(toolkit, id);
  return id;
}

export async function connectLink(userId: ObjectId, toolkit: string) {
  if (!knownApps.has(toolkit)) throw new Error("Unknown app");
  const req = await client().connectedAccounts.link(userId.toString(), await authConfigId(toolkit), { callbackUrl: `${APP_URL}/connect?connected=composio` });
  return req.redirectUrl!;
}

export async function connectedApps(userId: ObjectId) {
  const res = await client().connectedAccounts.list({ userIds: [userId.toString()] });
  return (res.items ?? []).filter(a => a.status === "ACTIVE" && knownApps.has(a.toolkit.slug)).map(a => ({ id: a.id, toolkit: a.toolkit.slug }));
}

export async function disconnectApp(userId: ObjectId, toolkit: string) {
  // Listing is filtered by this user's id, so a user can only remove their own accounts.
  for (const a of (await client().connectedAccounts.list({ userIds: [userId.toString()] })).items ?? [])
    if (a.toolkit.slug === toolkit) await client().connectedAccounts.delete(a.id);
}

export const disconnectAll = async (userId: ObjectId) => {
  for (const a of (await client().connectedAccounts.list({ userIds: [userId.toString()] })).items ?? []) await client().connectedAccounts.delete(a.id);
};

async function allTools(toolkit: string): Promise<AppTool[]> {
  g._tools ??= new Map();
  const hit = g._tools.get(toolkit);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.tools;
  const raw = await client().tools.getRawComposioTools({ toolkits: [toolkit], limit: 300 });
  const tools = raw.filter(t => !t.isDeprecated).map(t => ({
    slug: t.slug, toolkit, description: (t.description ?? "").slice(0, 300), inputParameters: t.inputParameters,
    version: t.version as string, category: categorize(t.slug, composioHints(t.tags)),
  }));
  g._tools.set(toolkit, { at: Date.now(), tools });
  return tools;
}

/** Tools of the user's connected apps that their permissions allow (read only unless they chose more). */
export async function appToolsFor(userId: ObjectId) {
  const kits = [...new Set((await connectedApps(userId)).map(a => a.toolkit))];
  const perms = await allPerms(userId);
  return (await Promise.all(kits.map(allTools))).flat().filter(t => allowed(t.category, { ...READ_ONLY, ...perms[`composio:${t.toolkit}`] }));
}

/** Per connected app: how many tools fall in each category (for the permissions screen). */
export async function appToolCounts(userId: ObjectId) {
  const kits = [...new Set((await connectedApps(userId)).map(a => a.toolkit))];
  return Promise.all(kits.map(async k => {
    const counts: Record<Category, number> = { read: 0, write: 0, send: 0, delete: 0 };
    for (const t of await allTools(k)) counts[t.category]++;
    return { key: `composio:${k}`, toolkit: k, counts };
  }));
}

export async function runAppTool(userId: ObjectId, slug: string, args: Record<string, unknown>) {
  const tool = (await appToolsFor(userId)).find(t => t.slug === slug);
  if (!tool) return { error: `"${slug}" isn't allowed. The user controls what their AI may do per app in Joyou Settings -> AI permissions (default: read only).` };
  const r = await client().tools.execute(slug, { userId: userId.toString(), arguments: args, version: tool.version });
  await logAction(userId, tool.toolkit, slug, tool.category, !!r.successful);
  return { text: JSON.stringify(r.data ?? r.error ?? null).slice(0, 20_000), isError: !r.successful };
}

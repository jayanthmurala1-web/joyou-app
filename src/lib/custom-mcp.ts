import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { UnauthorizedError, auth, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { ObjectId, type WithId, type Document } from "mongodb";
import { db } from "./db";
import { guardedFetch } from "./net-guard";
import { allPerms, logAction } from "./permissions";
import { READ_ONLY, allowed, categorize, mcpHints, type Category } from "./tool-filter";
import { APP_URL } from "./oauth";
import { decrypt, encrypt, randomToken } from "./oauth-core";

// Custom MCP connectors: a user adds any remote MCP server; Joyou logs in to it (OAuth) and passes only its
// READ-ONLY tools to the user's AI. Tokens are stored encrypted; results are labelled untrusted by the caller.

export const CALLBACK = `${APP_URL}/api/mcp-servers/callback`;
const col = async () => (await db()).collection("mcp_servers");
const seal = (v: unknown) => encrypt(JSON.stringify(v));
const open = (v?: string) => (v ? JSON.parse(decrypt(v)) : undefined);

// OAuth state for one server lives on its Mongo doc. lastAuthUrl captures where to send the browser.
class StoredProvider implements OAuthClientProvider {
  lastAuthUrl?: string;
  constructor(private doc: WithId<Document>) {}
  get redirectUrl() { return CALLBACK; }
  get clientMetadata() {
    return { client_name: "Joyou", redirect_uris: [CALLBACK], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" };
  }
  async state() {
    const state = randomToken();
    await (await col()).updateOne({ _id: this.doc._id }, { $set: { state, stateExpiresAt: new Date(Date.now() + 10 * 60_000) } });
    return state;
  }
  clientInformation() { return open(this.doc.clientInfoEnc); }
  async saveClientInformation(info: unknown) { await this.save({ clientInfoEnc: seal(info) }); }
  tokens() { return open(this.doc.tokensEnc); }
  async saveTokens(t: unknown) { await this.save({ tokensEnc: seal(t) }); }
  redirectToAuthorization(url: URL) { this.lastAuthUrl = url.toString(); }
  async saveCodeVerifier(v: string) { await this.save({ verifierEnc: encrypt(v) }); }
  codeVerifier() { return decrypt(this.doc.verifierEnc); }
  private async save(fields: Document) {
    Object.assign(this.doc, fields);
    await (await col()).updateOne({ _id: this.doc._id }, { $set: fields });
  }
}

async function withClient<T>(doc: WithId<Document>, fn: (c: Client) => Promise<T>) {
  const provider = new StoredProvider(doc);
  const client = new Client({ name: "joyou", version: "0.1.0" });
  try {
    // Servers added with an API key send it as a Bearer token; the rest log in with OAuth.
    const opts = doc.apiKeyEnc
      ? { requestInit: { headers: { Authorization: `Bearer ${decrypt(doc.apiKeyEnc)}` } }, fetch: guardedFetch }
      : { authProvider: provider, fetch: guardedFetch };
    await client.connect(new StreamableHTTPClientTransport(new URL(doc.url), opts));
    return { ok: await fn(client) as T, provider };
  } catch (e) {
    if (e instanceof UnauthorizedError) return { ok: undefined, provider };
    throw e;
  } finally {
    await client.close().catch(() => {});
  }
}

async function refreshTools(doc: WithId<Document>) {
  const r = await withClient(doc, c => c.listTools());
  if (!r.ok) {
    if (doc.apiKeyEnc || !r.provider.lastAuthUrl) throw new Error("The server said no. Check the API key and try again.");
    return { authUrl: r.provider.lastAuthUrl };
  }
  // Keep every tool with its category; the user's permissions decide which the AI may use.
  const tools = r.ok.tools.slice(0, 200).map(t => ({ name: t.name, description: (t.description ?? "").slice(0, 300), category: categorize(t.name, mcpHints(t.annotations)) }));
  await (await col()).updateOne({ _id: doc._id }, { $set: { status: "connected", tools, connectedAt: new Date() }, $unset: { state: "", hiddenTools: "" } });
  return { tools };
}

// Turn library errors into something a person can act on.
const friendly = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  console.error("[custom-mcp]", e); // the user sees a friendly line; the real cause goes to server logs
  if (/dynamic client registration/i.test(m)) return "This server doesn't let apps sign in for you. Add it again with an API key or personal access token.";
  if (/private network|Only https|API key/.test(m)) return m;
  if (/unauthorized|forbidden|authentication failed|\b40[13]\b/i.test(m)) return "The server rejected that API key. Check it (and its permissions) and try again.";
  if (/404|405|Not Found/i.test(m)) return "No MCP server answered at that URL. Check the address (it often ends in /mcp).";
  return "Couldn't connect to that server. Check the URL and try again.";
};

export async function addServer(userId: ObjectId, name: string, url: string, apiKey?: string) {
  const c = await col();
  if ((await c.countDocuments({ userId })) >= 10) throw new Error("You can add up to 10 custom connectors.");
  const { insertedId } = await c.insertOne({ userId, name, url, status: "pending", createdAt: new Date(), ...(apiKey && { apiKeyEnc: encrypt(apiKey) }) });
  try {
    return await refreshTools((await c.findOne({ _id: insertedId }))!);
  } catch (e) {
    await c.deleteOne({ _id: insertedId }); // don't leave a broken entry behind
    throw new Error(friendly(e));
  }
}

/** Retry a server stuck on "needs sign-in": returns a fresh login link, or the tools if it now works. */
export async function reconnectServer(userId: ObjectId, id: string) {
  if (!ObjectId.isValid(id)) return null;
  const doc = await (await col()).findOne({ userId, _id: new ObjectId(id) });
  if (!doc) return null;
  try { return await refreshTools(doc); } catch (e) { throw new Error(friendly(e)); }
}

export async function finishLogin(userId: ObjectId, state: string, code: string) {
  const doc = await (await col()).findOne({ userId, state, stateExpiresAt: { $gt: new Date() } });
  if (!doc) return false;
  const provider = new StoredProvider(doc);
  await auth(provider, { serverUrl: doc.url, authorizationCode: code, fetchFn: guardedFetch });
  return !!(await refreshTools(doc)).tools;
}

type ServerTool = { name: string; description: string; category: Category };
// Servers added before permissions existed stored only read-only tools without a category.
const withCategory = (ts: Partial<ServerTool>[] = []) => ts.map(t => ({ name: t.name!, description: t.description ?? "", category: t.category ?? "read" }));

export const listServers = async (userId: ObjectId) =>
  (await (await col()).find({ userId }).project({ name: 1, url: 1, status: 1, tools: 1 }).toArray())
    .map(s => ({ id: s._id.toString(), name: s.name as string, url: s.url as string, status: s.status as string, tools: withCategory(s.tools) }));

/** The user's connected servers with only the tools their permissions allow. */
export async function allowedServerTools(userId: ObjectId) {
  const perms = await allPerms(userId);
  return (await listServers(userId)).filter(s => s.status === "connected")
    .map(s => ({ ...s, tools: s.tools.filter(t => allowed(t.category, { ...READ_ONLY, ...perms[`mcp:${s.id}`] })) }));
}

export const removeServer = async (userId: ObjectId, id: string) =>
  ObjectId.isValid(id) && (await (await col()).deleteOne({ userId, _id: new ObjectId(id) })).deletedCount === 1;

/** Call one read-only tool on one of the user's servers. Returns plain text (caller labels it untrusted). */
export async function callTool(userId: ObjectId, serverId: string, tool: string, args: Record<string, unknown>) {
  if (!ObjectId.isValid(serverId)) return { error: "Unknown connector." };
  const doc = await (await col()).findOne({ userId, _id: new ObjectId(serverId), status: "connected" });
  if (!doc) return { error: "That custom connector isn't connected." };
  const t = withCategory(doc.tools).find(x => x.name === tool);
  if (!t) return { error: `"${tool}" isn't a tool on ${doc.name}.` };
  if (!allowed(t.category, { ...READ_ONLY, ...(await allPerms(userId))[`mcp:${serverId}`] }))
    return { error: `"${tool}" (${t.category}) isn't allowed. The user controls this in Joyou Settings -> AI permissions.` };
  const r = await withClient(doc, c => c.callTool({ name: tool, arguments: args }));
  if (!r.ok) return { error: `${doc.name} needs the user to reconnect it on Joyou's Connections page.` };
  await logAction(userId, doc.name as string, tool, t.category, !r.ok.isError);
  const text = ((r.ok.content ?? []) as { type: string; text?: string }[]).map(p => (p.type === "text" ? p.text : `[${p.type}]`)).join("\n");
  return { text: text.slice(0, 20_000), isError: !!r.ok.isError, server: doc.name as string };
}

import { ObjectId } from "mongodb";
import { appToolCounts, composioReady } from "@/lib/composio";
import { COMPOSIO_APPS } from "@/lib/connectors";
import { listServers } from "@/lib/custom-mcp";
import { PERM_KEY, browserReady } from "@/lib/browser";
import { allPerms, recentActions, setPerms } from "@/lib/permissions";
import { currentUserId, unauthorized } from "@/lib/session";
import { READ_ONLY, parsePerms, type Category } from "@/lib/tool-filter";

const count = (cats: Category[]) => {
  const c: Record<Category, number> = { read: 0, write: 0, send: 0, delete: 0 };
  for (const x of cats) c[x]++;
  return c;
};

// Every connected app / custom server with its tool counts per category and the user's current permissions.
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const [perms, apps, servers, activity] = await Promise.all([
    allPerms(userId), composioReady() ? appToolCounts(userId).catch(() => []) : [], listServers(userId), recentActions(userId),
  ]);
  const name = (tk: string) => COMPOSIO_APPS.find(a => a.toolkit === tk)?.name ?? tk;
  return Response.json({
    items: [
      ...apps.map(a => ({ key: a.key, name: name(a.toolkit), kind: "App", counts: a.counts, perms: { ...READ_ONLY, ...perms[a.key] } })),
      ...servers.filter(s => s.status === "connected").map(s => ({
        key: `mcp:${s.id}`, name: s.name, kind: "Custom MCP", counts: count(s.tools.map(t => t.category)), perms: { ...READ_ONLY, ...perms[`mcp:${s.id}`] },
      })),
      ...(browserReady() ? [{ key: PERM_KEY, name: "Remote browser", kind: "Browser", counts: count(["read", "read", "write", "write", "send"]), perms: { ...READ_ONLY, ...perms[PERM_KEY] } }] : []),
    ],
    activity,
  });
}

// Change one app's permissions. The key must be an app or server this user actually connected.
export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const body = await req.json().catch(() => null);
  const perms = parsePerms(body?.perms), key = String(body?.key ?? "");
  if (!perms) return Response.json({ error: "Invalid permissions" }, { status: 400 });
  const [kind, id] = key.split(":");
  let known = key === PERM_KEY && browserReady();
  if (kind === "composio") known = COMPOSIO_APPS.some(a => a.toolkit === id);
  if (kind === "mcp") known = ObjectId.isValid(id) && (await listServers(userId)).some(s => s.id === id);
  if (!known) return Response.json({ error: "Unknown app" }, { status: 404 });
  await setPerms(userId, key, perms);
  return new Response(null, { status: 204 });
}

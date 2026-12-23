import { z } from "zod";
import { addServer, listServers } from "@/lib/custom-mcp";
import { assertPublicUrl } from "@/lib/net-guard";
import { currentUserId, unauthorized } from "@/lib/session";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  return Response.json(await listServers(userId));
}

const NewServer = z.object({ name: z.string().trim().min(1).max(60), url: z.string().trim().url().max(500), apiKey: z.string().trim().max(2000).optional() }).strict();

// Add a custom MCP connector. Returns { authUrl } when the server needs the user to sign in first.
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = NewServer.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Give it a name and a valid https:// MCP URL." }, { status: 400 });
  try {
    await assertPublicUrl(parsed.data.url);
    return Response.json(await addServer(userId, parsed.data.name, parsed.data.url, parsed.data.apiKey || undefined));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Couldn't connect to that server." }, { status: 400 });
  }
}

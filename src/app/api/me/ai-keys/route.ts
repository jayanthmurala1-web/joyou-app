import { z } from "zod";
import { LOCAL_ONLY, isAiProvider, keyShapeProblem, listAiKeys, normalizeBaseUrl, removeAiKey, saveAiKey } from "@/lib/ai-keys";
import { isLocalMode } from "@/lib/local";
import { makeModel } from "@/lib/agent-model";
import { rateLimit } from "@/lib/rate-limit";
import { currentUserId, unauthorized } from "@/lib/session";

// The user's own AI key. The key goes in once and is never sent back: GET shows only the last 4 characters.
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  return Response.json({ ...(await listAiKeys(userId)), local: isLocalMode() }, { headers: { "cache-control": "no-store" } });
}

const Body = z.object({
  provider: z.string().refine(isAiProvider, "Unknown provider"),
  key: z.string().trim().max(300).default(""), // empty is fine for a local server that needs no key
  baseUrl: z.string().trim().max(300).optional(),
  model: z.string().trim().regex(/^[\w.:/-]{1,80}$/, "That model name looks wrong").optional().or(z.literal("")),
}).strict();

export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { key, model } = parsed.data;
  const provider = parsed.data.provider as Parameters<typeof keyShapeProblem>[0];
  if (provider === "chatgpt") return Response.json({ error: "Use the Sign in with ChatGPT button." }, { status: 400 });
  if (LOCAL_ONLY.includes(provider) && !isLocalMode()) return Response.json({ error: "This only works in the downloaded Joyou app, not on the website." }, { status: 403 });
  let baseUrl: string | undefined;
  if (provider === "compatible") {
    baseUrl = normalizeBaseUrl(parsed.data.baseUrl ?? "");
    if (!baseUrl) return Response.json({ error: "Enter the server address, like http://localhost:11434/v1" }, { status: 400 });
    if (!model) return Response.json({ error: "Enter the model name your server uses." }, { status: 400 });
  } else {
    if (!key) return Response.json({ error: "Paste your API key." }, { status: 400 });
    const wrong = keyShapeProblem(provider, key);
    if (wrong) return Response.json({ error: wrong }, { status: 400 });
  }
  // Each check is a real call to the provider on the user's key: cap it so this can't be used to hammer them.
  if (!(await rateLimit(`aikey:${userId}`, 20, 3600_000))) return Response.json({ error: "Too many tries. Wait a while and try again." }, { status: 429 });

  // Prove the key works before saving it. Error text is fixed: provider errors can echo request details.
  try {
    await makeModel(provider, key, model || undefined, baseUrl)({ system: "Reply with OK.", history: [{ role: "user", text: "Say OK." }], tools: [] });
  } catch (e) {
    const status = (e as { status?: number; code?: number })?.status ?? (e as { code?: number })?.code;
    if (status !== 429) { // 429 = the key is real but out of quota right now, so saving it is right
      const bad = status === 400 || status === 401 || status === 403 || status === 404;
      const where = provider === "compatible" ? "Couldn't get an answer from that server. Is it running, and is the model name right?" : "Couldn't reach the provider. Try again in a minute.";
      return Response.json({ error: bad ? "The provider rejected this key (or the model name). Check it and try again." : where }, { status: bad ? 400 : 502 });
    }
  }
  await saveAiKey(userId, provider, key, model || undefined, baseUrl);
  return Response.json({ ...(await listAiKeys(userId)), local: isLocalMode() }, { headers: { "cache-control": "no-store" } });
}

export async function DELETE(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const provider = new URL(req.url).searchParams.get("provider");
  if (!isAiProvider(provider)) return Response.json({ error: "Unknown provider" }, { status: 400 });
  await removeAiKey(userId, provider);
  return new Response(null, { status: 204 });
}

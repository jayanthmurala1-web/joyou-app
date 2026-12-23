import { z } from "zod";
import { db } from "@/lib/db";
import { runAgent, type Event } from "@/lib/agent";
import { agentModel } from "@/lib/agent-model";
import { canUseAgent } from "@/lib/ai-keys";
import { isBusy } from "@/lib/gemini-call";
import { rateLimit } from "@/lib/rate-limit";
import { currentUserId, unauthorized } from "@/lib/session";

export const maxDuration = 300;
const DAILY_MESSAGES = 50;

// The page keeps the chat (no history stored here); it sends the plain user/assistant text each time.
const Body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "model"]), text: z.string().trim().min(1).max(4000) }).strict()).min(1).max(40)
    .refine(m => m.at(-1)!.role === "user", "Last message must be from the user"),
}).strict();

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  // shortcut: access is a manual flag until billing exists; billing will set it for the top plan.
  const user = await (await db()).collection("users").findOne({ _id: userId }, { projection: { agentAccess: 1 } });
  if (!(await canUseAgent(userId, user?.agentAccess))) return Response.json({ error: "The in-app agent is part of the top plan." }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const model = await agentModel(userId);
  if (!model) return Response.json({ error: "The agent isn't set up on this server." }, { status: 503 });
  if (!(await rateLimit(`agent:${userId}`, DAILY_MESSAGES, 24 * 3600_000))) return Response.json({ error: `You've used today's ${DAILY_MESSAGES} agent messages. Try again tomorrow.` }, { status: 429 });

  // NDJSON stream: one event per line (tool steps as they happen, then the answer).
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      // If the browser leaves (refresh, tab closed) the run still finishes so its work is saved; we just stop sending.
      let open = true;
      const emit = (e: Event) => { if (!open) return; try { ctrl.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch { open = false; } };
      try {
        await runAgent(userId, parsed.data.messages.map(m => m.role === "user" ? { role: "user", text: m.text } : { role: "model", text: m.text }), model, emit);
      } catch (e) {
        console.error("agent failed", e);
        // Quota or overload at the AI provider is not a bug: say so instead of a vague error.
        const status = (e as { status?: number })?.status, quota = status === 429;
        emit({ type: "error", error: quota ? "The AI service is at its usage limit right now. Try again in a few minutes." : isBusy(e) || (status ?? 0) >= 500 ? "Your AI provider is overloaded right now. Try again in a few minutes, or pick another AI in Settings." : status === 401 || status === 403 ? "Your AI provider rejected the key. Check it in Settings." : "The agent hit an error. Try again." });
      }
      if (open) try { ctrl.close(); } catch {}
    },
    cancel() { /* client went away; emit() notices on its next write */ },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}

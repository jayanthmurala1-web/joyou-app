import type { ObjectId } from "mongodb";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildMcpServer } from "./mcp-tools";

// In-app agent: the same MCP server the user's own AI uses (same tools, rules, permissions), driven by our model.
// Model-agnostic: each provider is one function that turns this history into its own format.

export type Call = { id: string; name: string; args: Record<string, unknown> };
export type Msg =
  | { role: "user"; text: string }
  | { role: "model"; text?: string; calls?: Call[]; raw?: unknown } // raw: provider's own turn, sent back as-is
  | { role: "tool"; results: { id: string; name: string; output: string }[] };
export type Tool = { name: string; description?: string; inputSchema: unknown };
export type Model = (a: { system: string; history: Msg[]; tools: Tool[] }) => Promise<Extract<Msg, { role: "model" }>>;
export type Event = { type: "step"; tool: string; ok: boolean; note?: string } | { type: "text"; text: string } | { type: "error"; error: string };

export const MAX_ROUNDS = 14; // a job application alone takes ~10 rounds (profile, job, open, fill, attach, check, mark ready)
const WRAP_UP = "You are out of steps. Do not call any tools. In 3 to 6 plain lines say what you finished, what failed and why, and what is left, so the user can continue.";
const AGENT_NOTE = `You are Joyou's in-app job assistant. Use the tools to act; never guess facts about the user or jobs.
If a tool says "Not allowed", tell the user which permission it needs (Settings -> AI permissions) or that they can do that step themselves.
When several tool calls don't depend on each other (e.g. get_profile and get_applications), request them together in one turn.
Keep replies short and plain. Write for a person: plain sentences or a short numbered list. Never answer with JSON or code blocks unless the user asks for them.`;

/** Runs one user message to completion: calls tools until the model answers in text, at most MAX_ROUNDS tool rounds. */
export async function runAgent(userId: ObjectId, history: Msg[], model: Model, emit: (e: Event) => void, maxRounds = MAX_ROUNDS) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const server = buildMcpServer(userId);
  const client = new Client({ name: "joyou-agent", version: "1" });
  await server.connect(a);
  await client.connect(b);
  try {
    const tools = (await client.listTools()).tools as Tool[];
    const system = `${AGENT_NOTE}\n\n${client.getInstructions() ?? ""}`; // includes the resume rules
    const h = [...history];
    for (let round = 0; ; round++) {
      const turn = await model({ system, history: h, tools });
      h.push(turn);
      if (!turn.calls?.length) { if (turn.text) emit({ type: "text", text: turn.text }); return; }
      if (round >= maxRounds) {
        h.pop(); // this turn's tool requests will not run, so drop them and ask for a wrap-up instead
        h.push({ role: "user", text: WRAP_UP });
        const last = await model({ system, history: h, tools: [] }).catch(() => undefined);
        emit({ type: "text", text: last?.text?.trim() || "I stopped after too many steps. Try a narrower request." });
        return;
      }
      const results = [];
      for (const c of turn.calls) {
        const r = await client.callTool({ name: c.name, arguments: c.args }).catch(e => ({ isError: true, content: [{ type: "text", text: String(e?.message ?? e) }] }));
        const output = (r.content as { type: string; text?: string }[]).map(p => p.text ?? "").join("\n");
        emit({ type: "step", tool: c.name, ok: !r.isError, note: r.isError ? output.split("\n")[0].slice(0, 160) : undefined }); // why a step failed, for the user
        results.push({ id: c.id, name: c.name, output });
      }
      h.push({ role: "tool", results });
    }
  } finally {
    await client.close().catch(() => {});
  }
}

import type { Model } from "./agent";
import { postJson } from "./agent-model";

// OpenAI adapter (Chat Completions + function calling), plain fetch.
export const openai = (model = process.env.OPENAI_MODEL || "gpt-6-luna", apiKey = process.env.OPENAI_API_KEY, baseUrl = "https://api.openai.com/v1"): Model => async ({ system, history, tools }) => {
  const messages: unknown[] = [{ role: "system", content: system }];
  for (const m of history) {
    if (m.role === "user") messages.push({ role: "user", content: m.text });
    else if (m.role === "tool") for (const r of m.results) messages.push({ role: "tool", tool_call_id: r.id, content: r.output });
    else messages.push({
      role: "assistant", content: m.text ?? null,
      ...(m.calls?.length ? { tool_calls: m.calls.map(c => ({ id: c.id, type: "function", function: { name: c.name, arguments: JSON.stringify(c.args) } })) } : {}),
    });
  }
  const res = await postJson(`${baseUrl}/chat/completions`, apiKey ? { authorization: `Bearer ${apiKey}` } : {}, {
    model, messages, ...(tools.length && { tools: tools.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } })) }),
  }) as { choices: { message: { content?: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[] };
  const msg = res.choices[0].message;
  const calls = (msg.tool_calls ?? []).map(c => ({ id: c.id, name: c.function.name, args: parseArgs(c.function.arguments) }));
  return { role: "model", text: calls.length ? undefined : (msg.content ?? ""), calls };
};

function parseArgs(s: string): Record<string, unknown> {
  try { return JSON.parse(s || "{}"); } catch { return {}; }
}

import type { Model } from "./agent";
import { postJson } from "./agent-model";

type Block = { type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> };

// Claude adapter (Messages API + tool use), plain fetch.
export const claude = (model = process.env.CLAUDE_MODEL || "claude-haiku-5-5", apiKey = process.env.ANTHROPIC_API_KEY): Model => async ({ system, history, tools }) => {
  const messages: unknown[] = [];
  for (const m of history) {
    if (m.role === "user") messages.push({ role: "user", content: m.text });
    else if (m.role === "tool") messages.push({ role: "user", content: m.results.map(r => ({ type: "tool_result", tool_use_id: r.id, content: r.output })) });
    else {
      const content = [
        ...(m.text ? [{ type: "text", text: m.text }] : []),
        ...(m.calls ?? []).map(c => ({ type: "tool_use", id: c.id, name: c.name, input: c.args })),
      ];
      if (content.length) messages.push({ role: "assistant", content }); // the API rejects empty content
    }
  }
  const res = await postJson("https://api.anthropic.com/v1/messages", { "x-api-key": apiKey ?? "", "anthropic-version": "2023-06-01" }, {
    model, max_tokens: 4096, system, messages,
    ...(tools.length && { tools: tools.map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema })) }),
  }) as { content: Block[] };
  const calls = res.content.filter(b => b.type === "tool_use").map(b => ({ id: b.id!, name: b.name!, args: b.input ?? {} }));
  const text = res.content.filter(b => b.type === "text").map(b => b.text).join("");
  return { role: "model", text: calls.length ? undefined : text, calls };
};

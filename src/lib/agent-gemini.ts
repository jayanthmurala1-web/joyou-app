import { GoogleGenAI, ThinkingLevel, type Content } from "@google/genai";
import type { Model } from "./agent";

// Gemini adapter. Model turns are replayed as Gemini returned them (raw), which keeps its thought signatures intact.
export const gemini = (model = "gemini-3.5-flash", apiKey = process.env.GEMINI_API_KEY): Model => {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 60_000 } });
  return async ({ system, history, tools }) => {
    const contents: Content[] = history.map(m =>
      m.role === "user" ? { role: "user", parts: [{ text: m.text }] }
      : m.role === "tool" ? { role: "user", parts: m.results.map(r => ({ functionResponse: { id: r.id, name: r.name, response: { output: r.output } } })) }
      : (m.raw as Content) ?? { role: "model", parts: [{ text: m.text ?? "" }] });
    const res = await ai.models.generateContent({
      model, contents,
      // Default thinking spent ~20s per step (tools take ~0.1s). LOW keeps tool choice sound and is far faster.
      config: { systemInstruction: system, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }, ...(tools.length && { tools: [{ functionDeclarations: tools.map(t => ({ name: t.name, description: t.description, parametersJsonSchema: t.inputSchema })) }] }) },
    });
    const calls = (res.functionCalls ?? []).map((c, i) => ({ id: c.id ?? `call_${i}`, name: c.name ?? "", args: (c.args ?? {}) as Record<string, unknown> }));
    return { role: "model", text: calls.length ? undefined : res.text, calls, raw: res.candidates?.[0]?.content };
  };
};

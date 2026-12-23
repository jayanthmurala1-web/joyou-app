"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// The agent chat lives in the app layout, not the /agent page, so it keeps running (and keeps its answer)
// while the user moves between pages. A full refresh still clears it: v1 stores no chat history.
export type Turn = { role: "user" | "model"; text: string; steps?: { tool: string; ok: boolean; note?: string }[]; error?: boolean };
type Agent = { turns: Turn[]; busy: boolean; unread: boolean; send: (text: string) => void };

const Ctx = createContext<Agent | null>(null);
export const useAgent = () => useContext(Ctx);

export default function AgentProvider({ children }: { children: React.ReactNode }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(false);
  const path = usePathname();
  useEffect(() => { if (path.startsWith("/agent")) setUnread(false); }, [path]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const history = [...turns.filter(t => !t.error && t.text), { role: "user" as const, text }];
    setTurns(ts => [...ts, { role: "user", text }, { role: "model", text: "", steps: [] }]);
    setBusy(true);
    const update = (fn: (t: Turn) => Turn) => setTurns(ts => [...ts.slice(0, -1), fn(ts.at(-1)!)]);
    try {
      const res = await fetch("/api/agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: history.map(({ role, text }) => ({ role, text })) }) });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? "The agent couldn't answer. Try again.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split("\n"); buf = lines.pop()!;
        for (const line of lines.filter(Boolean)) {
          const e = JSON.parse(line);
          if (e.type === "step") update(t => ({ ...t, steps: [...(t.steps ?? []), { tool: e.tool, ok: e.ok, note: e.note }] }));
          if (e.type === "text") update(t => ({ ...t, text: e.text }));
          if (e.type === "error") update(t => ({ ...t, text: e.error, error: true }));
        }
      }
    } catch (e) {
      update(t => ({ ...t, text: (e as Error).message, error: true }));
    } finally {
      setBusy(false);
      if (!window.location.pathname.startsWith("/agent")) setUnread(true);
    }
  }

  return <Ctx.Provider value={{ turns, busy, unread, send }}>{children}</Ctx.Provider>;
}

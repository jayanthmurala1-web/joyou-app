"use client";
import { useEffect, useState } from "react";
import { Badge } from "./ui";

type Conn = { clientId: string; name: string; since: string };

// AI apps (Claude, ChatGPT...) holding access to this Joyou account, with Revoke.
export default function AiApps() {
  const [conns, setConns] = useState<Conn[] | null>(null);
  const load = () => fetch("/api/me/ai-connections").then(r => r.json()).then(d => setConns(d.connections ?? [])).catch(() => setConns([]));
  useEffect(() => { load(); }, []);
  const revoke = async (id: string) => { await fetch(`/api/me/ai-connections?client=${encodeURIComponent(id)}`, { method: "DELETE" }); load(); };
  if (conns === null) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!conns.length) return <p className="text-sm text-slate-500">No AI apps connected. Add Joyou to Claude or ChatGPT from the Connections page.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {conns.map(c => (
        <li key={c.clientId} className="flex items-center justify-between py-2 text-sm">
          <span><Badge tone="green">Connected</Badge> <b>{c.name}</b> <span className="text-slate-500">since {new Date(c.since).toLocaleDateString()}</span></span>
          <button className="text-red-600 hover:underline" onClick={() => revoke(c.clientId)}>Revoke</button>
        </li>
      ))}
    </ul>
  );
}

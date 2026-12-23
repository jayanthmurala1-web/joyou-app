"use client";
import { useEffect, useState } from "react";
import { Badge, Card } from "./ui";

type Perms = { write: boolean; send: boolean; delete: boolean };
type Item = { key: string; name: string; kind: string; counts: Record<"read" | "write" | "send" | "delete", number>; perms: Perms };
type Act = { at: string; app: string; tool: string; category: string; ok: boolean };

const LEVELS: { k: keyof Perms; label: string; help: string; warn?: string }[] = [
  { k: "write", label: "Create and edit", help: "Drafts, calendar events, notes, labels." },
  { k: "send", label: "Send", help: "Send emails, replies, messages or posts to other people.", warn: "Your AI could send messages as you. Only enable this if you review what it does." },
  { k: "delete", label: "Delete", help: "Delete or trash emails, events, files.", warn: "Deleted items may not be recoverable." },
];

// Per-app control over what the user's AI may do through Joyou. Default: read only.
export default function PermissionsPanel() {
  const [data, setData] = useState<{ items: Item[]; activity: Act[] } | null>(null);
  const [error, setError] = useState("");
  const load = () => fetch("/api/me/permissions").then(r => r.json()).then(setData).catch(() => setError("Couldn't load permissions."));
  useEffect(() => { load(); }, []);

  const change = async (it: Item, k: keyof Perms, on: boolean) => {
    const lvl = LEVELS.find(l => l.k === k)!;
    if (on && lvl.warn && !window.confirm(`Allow "${lvl.label}" for ${it.name}?\n\n${lvl.warn}`)) return;
    const perms = { ...it.perms, [k]: on };
    const res = await fetch("/api/me/permissions", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: it.key, perms }) });
    if (!res.ok) return setError("Couldn't save. Try again.");
    setError("");
    setData(d => d && { ...d, items: d.items.map(x => (x.key === it.key ? { ...x, perms } : x)) });
  };

  if (!data) return <p className="text-sm text-slate-500">{error || "Loading…"}</p>;
  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!data.items.length && <Card><p className="text-sm text-slate-600">No apps connected yet. Connect Gmail, Calendar or a custom MCP server on the Connections page.</p></Card>}
      {data.items.map(it => (
        <Card key={it.key}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">{it.name} <span className="text-xs font-normal text-slate-500">({it.kind})</span></h3>
            {!it.perms.write && !it.perms.send && !it.perms.delete ? <Badge tone="green">Read only</Badge> : <Badge tone="amber">Extra access on</Badge>}
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-start gap-3">
              <input type="checkbox" checked disabled className="mt-1" aria-label="Read (always on)" />
              <span><b>Read</b> <span className="text-slate-500">({it.counts.read} tools)</span><br /><span className="text-slate-500">Search and read. Always on.</span></span>
            </li>
            {LEVELS.map(l => (
              <li key={l.k} className="flex items-start gap-3">
                <input type="checkbox" className="mt-1" aria-label={`${l.label} for ${it.name}`} checked={it.perms[l.k]} disabled={!it.counts[l.k]}
                  onChange={e => change(it, l.k, e.target.checked)} />
                <span><b>{l.label}</b> <span className="text-slate-500">({it.counts[l.k]} tools)</span><br /><span className="text-slate-500">{l.help}</span></span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <Card>
        <h3 className="font-semibold">What your AI did</h3>
        <p className="mb-2 text-xs text-slate-500">Every create, send or delete action through Joyou, last 90 days.</p>
        {!data.activity.length ? <p className="text-sm text-slate-500">Nothing yet. Reading is not logged.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {data.activity.map((a, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span><Badge tone={a.category === "write" ? "indigo" : "amber"}>{a.category}</Badge> {a.app}: <code className="text-xs">{a.tool}</code> {!a.ok && <span className="text-red-600">(failed)</span>}</span>
                <span className="text-xs text-slate-500">{new Date(a.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

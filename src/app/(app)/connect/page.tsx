"use client";
import { useEffect, useState } from "react";
import AutomationCard from "@/components/AutomationCard";
import PdfUpload from "@/components/PdfUpload";
import { COMPOSIO_APPS, MCP_APPS } from "@/lib/connectors";
import { PLATFORMS } from "@/lib/platforms";
import AppIcon from "@/components/AppIcon";
import { Card, PageTitle, btn, input } from "@/components/ui";

const btnSm = "rounded-full bg-lime px-3 py-1.5 text-xs font-semibold text-night hover:bg-[#d6fa66] disabled:opacity-50";
const CAT: Record<string, string> = {
  github: "Code", gitlab: "Code", npm: "Code", huggingface: "Code", stackoverflow: "Code", devto: "Code",
  leetcode: "Contests", codeforces: "Contests", kaggle: "Contests",
  gmail: "Email & calendar", outlook: "Email & calendar", googlecalendar: "Email & calendar",
  googledrive: "Files & notes", notion: "Work tools", linear: "Work tools", jira: "Work tools", sentry: "Work tools", vercel: "Work tools", figma: "Design", dribbble: "Design",
  youtube: "Social", twitter: "Social", linkedin: "Social",
};
const CATS = [...new Set(Object.values(CAT))];

type Conn = { clientId: string; name: string; since: string };

export default function Connect() {
  const [mcpUrl, setMcpUrl] = useState("");
  const [conns, setConns] = useState<Conn[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [me, setMe] = useState<{ githubLogin?: string; connections?: { provider: string; login: string }[] }>({});
  const [msg, setMsg] = useState<Record<string, { text: string; ok: boolean }>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState<string | null>(null);
  const [servers, setServers] = useState<{ id: string; name: string; url: string; status: string; tools: { name: string }[] }[]>([]);
  const [srv, setSrv] = useState({ name: "", url: "", apiKey: "" });
  const [adding, setAdding] = useState(false);
  const [apps, setApps] = useState<{ ready: boolean; connected: string[] } | null>(null);
  const [post, setPost] = useState("");
  const [tab, setTab] = useState<"all" | "connected">("all");
  const [q, setQ] = useState("");
  const [ai, setAi] = useState<"claude" | "chatgpt">("claude");
  const [cat, setCat] = useState("All");
  const note = (k: string, text: string, ok: boolean) => setMsg(m => ({ ...m, [k]: { text, ok } }));
  const linked = (id: string) => me.connections?.find(c => c.provider === id)?.login;

  const load = () => fetch("/api/me/ai-connections").then(r => r.json()).then(d => { setMcpUrl(d.mcpUrl); setConns(d.connections); });
  const loadMe = () => fetch("/api/me/profile").then(r => r.json()).then(setMe).catch(() => {});
  const loadServers = () => fetch("/api/mcp-servers").then(r => r.json()).then(d => Array.isArray(d) && setServers(d)).catch(() => {});
  const loadApps = () => fetch("/api/connect/composio").then(r => r.json()).then(setApps).catch(() => setApps({ ready: false, connected: [] }));
  useEffect(() => {
    load(); loadMe(); loadServers(); loadApps();
    const q = new URLSearchParams(window.location.search);
    // Result of an OAuth connect redirect (GitHub).
    const done = q.get("connected"), err = q.get("error");
    if (done) note(done, "Connected.", true);
    else if (err) {
      const [id, why] = [err.split("_")[0], err.split("_").slice(1).join("_")];
      note(id, why === "not_configured" ? "Not set up yet: Joyou's app keys for this site are missing." : why === "empty" ? "Connected, but the profile has nothing public yet." : "Connection failed. Try again.", false);
    }
  }, []);

  const connectPlatform = async (id: string) => {
    const res = await fetch(`/api/connect/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: typed[id] ?? "" }) });
    const data = await res.json().catch(() => null);
    note(id, res.ok ? data.summary : data?.error ?? "Couldn't connect.", res.ok);
    if (res.ok) { setTyped(t => ({ ...t, [id]: "" })); setAsking(null); loadMe(); }
  };
  const disconnect = async (id: string) => {
    await fetch(id === "github" ? "/api/connect/github" : `/api/connect/${id}`, { method: "DELETE" });
    note(id, "Disconnected.", true);
    loadMe();
  };
  const addServer = async () => {
    setAdding(true);
    const res = await fetch("/api/mcp-servers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(srv) });
    const data = await res.json().catch(() => null);
    setAdding(false);
    if (!res.ok) return note("custom", data?.error ?? "Couldn't connect.", false);
    if (data.authUrl) { window.location.href = data.authUrl; return; } // server's own "Allow Joyou?" page
    note("custom", `Connected. ${data.tools?.length ?? 0} tools found; your AI can use the read-only ones (change in Settings → AI permissions).`, true);
    setSrv({ name: "", url: "", apiKey: "" }); loadServers();
  };
  const signInServer = async (id: string) => {
    const res = await fetch(`/api/mcp-servers/${id}`, { method: "POST" });
    const data = await res.json().catch(() => null);
    if (!res.ok) return note("custom", data?.error ?? "Couldn't connect.", false);
    if (data.authUrl) { window.location.href = data.authUrl; return; }
    note("custom", "Connected.", true); loadServers();
  };
  // One-click official MCP apps: same flow as a custom server, with the URL filled in.
  const connectMcpApp = async (id: string) => {
    const m = MCP_APPS.find(a => a.id === id)!;
    const res = await fetch("/api/mcp-servers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: m.name, url: m.url }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) return note(id, data?.error ?? "Couldn't connect.", false);
    if (data.authUrl) { window.location.href = data.authUrl; return; }
    note(id, "Connected.", true); loadServers();
  };
  const removeServer = async (id: string) => { await fetch(`/api/mcp-servers/${id}`, { method: "DELETE" }); loadServers(); };
  const savePost = async () => {
    if (!post.trim()) return;
    const res = await fetch("/api/facts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "post", text: `LinkedIn post: ${post.trim()}`.slice(0, 500) }) });
    note("post", res.ok ? "Saved as a fact. Your AI can now cite it." : (await res.json().catch(() => null))?.error ?? "Couldn't save.", res.ok);
    if (res.ok) setPost("");
  };
  type App = { id: string; name: string; reads: string; kind: "github" | "username" | "composio" | "mcp"; user?: string; on: boolean; serverId?: string; pending?: boolean };
  const allApps: App[] = [
    { id: "github", name: "GitHub", reads: "repos and READMEs", kind: "github" as const, user: me.githubLogin },
    ...PLATFORMS.map(p => ({ id: p.id, name: p.name, reads: "public profile", kind: "username" as const, user: linked(p.id) })),
    ...MCP_APPS.map(m => { const s = servers.find(x => x.url === m.url); return { id: m.id, name: m.name, reads: m.reads, kind: "mcp" as const, user: s?.status === "connected" ? "" : undefined, serverId: s?.id, pending: !!s && s.status !== "connected" }; }),
    ...COMPOSIO_APPS.map(a => ({ id: a.toolkit, name: a.name, reads: a.reads, kind: "composio" as const, user: apps?.connected.includes(a.toolkit) ? "" : undefined })),
  ].map(x => ({ ...x, on: x.user !== undefined }));
  const shown = allApps.filter(x => (tab === "all" || x.on) && (cat === "All" || CAT[x.id] === cat) && x.name.toLowerCase().includes(q.trim().toLowerCase()));
  const Note = ({ k }: { k: string }) => msg[k] ? <p className={`mt-2 text-sm ${msg[k].ok ? "text-green-700" : "text-red-600"}`}>{msg[k].text}</p> : null;
  const revoke = async (clientId: string) => {
    await fetch(`/api/me/ai-connections?client=${encodeURIComponent(clientId)}`, { method: "DELETE" });
    load();
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageTitle title="Connections" sub="Plug in your AI, then connect the places your work lives." />
        <div className="mb-8 flex gap-2 font-mono text-xs">
          <span className="rounded-full bg-moss px-3 py-1.5 ring-1 ring-paper/10"><b className="text-lime">{conns?.length ?? 0}</b> AI</span>
          <span className="rounded-full bg-moss px-3 py-1.5 ring-1 ring-paper/10"><b className="text-lime">{allApps.filter(x => x.on).length + servers.filter(s => s.status === "connected").length}</b> apps</span>
        </div>
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-paper/[0.08] bg-gradient-to-br from-pine via-moss to-moss p-6 md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-lime/10 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-sage">Step 1 · Your AI</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">Connect your AI<span className="text-lime">!</span></h2>
            <p className="mt-2 max-w-md text-sm text-sage">Add Joyou to Claude or ChatGPT once. Your AI never sees your password, and it can only read until you say otherwise.</p>

            <div className="mt-6 flex items-center gap-2 rounded-full bg-night/60 p-1.5 pl-5 ring-1 ring-paper/10">
              <code className="min-w-0 flex-1 truncate font-mono text-sm text-paper">{mcpUrl || "…"}</code>
              <button className={btnSm} disabled={!mcpUrl} onClick={async () => { await navigator.clipboard.writeText(mcpUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? "✓ Copied" : "Copy URL"}</button>
            </div>

            <div className="mt-6 inline-flex rounded-full bg-night/40 p-1 ring-1 ring-paper/10">
              {(["claude", "chatgpt"] as const).map(a => (
                <button key={a} onClick={() => setAi(a)} className={`rounded-full px-4 py-1.5 text-sm ${ai === a ? "bg-paper font-medium text-night" : "text-sage hover:text-paper"}`}>{a === "claude" ? "Claude" : "ChatGPT"}</button>
              ))}
            </div>
            <ol className="mt-4 space-y-3">
              {(ai === "claude"
                ? ["Open Settings → Connectors → Add custom connector.", "Paste the URL, click Connect, then Allow on Joyou.", "Ask: \"Find my best open jobs on Joyou and write resumes.\""]
                : ["Open Settings → Connectors (turn on Developer Mode if asked).", "Add a custom connector with the URL, then Allow on Joyou.", "Ask: \"Find my best open jobs on Joyou and write resumes.\""]
              ).map((t, i) => (
                <li key={t} className="flex gap-3 text-sm">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-lime font-mono text-xs font-bold text-night">{i + 1}</span>
                  <span className="pt-0.5 text-paper/90">{t}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-sage/70">Claude and ChatGPT on the web need Joyou&apos;s public URL; localhost only works with desktop apps like Claude Code.</p>
          </div>

          <div className="space-y-3">
            {[["claude", "Claude"], ["chatgpt", "ChatGPT"]].map(([id, name]) => {
              const c = conns?.find(x => x.name.toLowerCase().includes(id === "chatgpt" ? "chatgpt" : "claude") || (id === "chatgpt" && /openai/i.test(x.name)));
              return (
                <div key={id} className={`flex items-center gap-3 rounded-2xl bg-night/40 p-4 ring-1 ${c ? "ring-lime/30" : "ring-paper/10"}`}>
                  <AppIcon id={id} name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{name}</p>
                    <p className="truncate text-xs text-sage">{c ? `Connected since ${new Date(c.since).toLocaleDateString()}` : conns === null ? "Checking…" : "Not connected yet"}</p>
                  </div>
                  {c ? <button className="text-xs text-sage hover:text-red-600" onClick={() => revoke(c.clientId)}>Revoke</button> : <span className="size-2 rounded-full bg-sage/30" />}
                </div>
              );
            })}
            {conns?.filter(c => !/claude|chatgpt|openai/i.test(c.name)).map(c => (
              <div key={c.clientId} className="flex items-center gap-3 rounded-2xl bg-night/40 p-4 ring-1 ring-lime/30">
                <AppIcon id="" name={c.name} />
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.name}</p><p className="text-xs text-sage">Connected since {new Date(c.since).toLocaleDateString()}</p></div>
                <button className="text-xs text-sage hover:text-red-600" onClick={() => revoke(c.clientId)}>Revoke</button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <details className="group mt-4 rounded-2xl border border-paper/[0.07] bg-moss">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
          <span><span className="font-semibold">Run it every morning</span> <span className="text-sm text-slate-500">· a ready prompt for scheduled tasks in your AI</span></span>
          <span className="text-sage transition group-open:rotate-45">＋</span>
        </summary>
        <div className="px-1 pb-1"><AutomationCard /></div>
      </details>

      <p className="mt-12 font-mono text-[11px] uppercase tracking-[0.2em] text-sage">Step 2 · Your work</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="flex rounded-full bg-moss p-1 ring-1 ring-paper/10">
          {(["all", "connected"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm ${tab === t ? "bg-paper font-medium text-night" : "text-sage hover:text-paper"}`}>
              {t === "all" ? "All" : "Connected"} <span className="ml-1 font-mono text-xs opacity-60">{t === "all" ? allApps.length : allApps.filter(x => x.on).length}</span>
            </button>
          ))}
        </div>
        <input aria-label="Search apps" className={`${input} max-w-xs flex-1 !rounded-full`} placeholder="Search apps…" value={q} onChange={e => setQ(e.target.value)} />
        <a href="#custom" className={`${btn} ml-auto`}>+ Add custom MCP</a>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {["All", ...CATS].map(c => (
          <button key={c} onClick={() => setCat(c)} className={`rounded-full px-3 py-1 text-xs ring-1 ${cat === c ? "bg-lime/15 text-lime ring-lime/40" : "text-sage ring-paper/10 hover:text-paper"}`}>{c}</button>
        ))}
      </div>
      <h2 className="mt-6 font-display text-xl font-bold">{tab === "connected" ? "Connected apps" : "All apps"}</h2>
      <p className="mb-4 mt-1 text-sm text-slate-500">Your AI reads these live when it builds a resume. Read-only until you allow more in Settings → AI permissions.</p>
      {shown.length === 0 && <Card><p className="text-sm text-slate-500">{tab === "connected" ? "Nothing connected yet. Start with GitHub." : "No apps match."}</p></Card>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map(x => {
          const p = PLATFORMS.find(p => p.id === x.id);
          const start = x.kind === "github" ? "/api/connect/github/start" : x.kind === "composio" ? `/api/connect/composio/${x.id}/start` : "";
          return (
            <div key={x.id} className={`flex flex-col rounded-2xl border bg-moss p-4 transition ${x.on ? "border-lime/25" : "border-paper/[0.07] hover:border-paper/20"}`}>
              <div className="flex items-center gap-3">
                <AppIcon id={x.id} name={x.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{x.name}</p>
                  <p className="truncate text-xs text-slate-500">{x.on && x.user ? `as ${x.user}` : x.reads}</p>
                </div>
                {x.on ? <span className="text-xs font-medium text-lime">✓ Active</span>
                  : x.kind === "username" ? <button className={btnSm} onClick={() => setAsking(asking === x.id ? null : x.id)}>Connect</button>
                  : x.kind === "mcp" ? <button className={btnSm} onClick={() => x.pending && x.serverId ? signInServer(x.serverId) : connectMcpApp(x.id)}>{x.pending ? "Sign in" : "Connect"}</button>
                  : x.kind === "composio" && !apps?.ready ? <span className="text-xs text-slate-400">Soon</span>
                  : <a className={btnSm} href={start}>Connect</a>}
              </div>
              {asking === x.id && p && (
                <div className="mt-3">
                  <div className="flex gap-2">
                    <input autoFocus aria-label={p.label} className={input} placeholder={p.placeholder} value={typed[p.id] ?? ""}
                      onChange={e => setTyped(t => ({ ...t, [p.id]: e.target.value }))} onKeyDown={e => e.key === "Enter" && connectPlatform(p.id)} />
                    <button className={btnSm} onClick={() => connectPlatform(p.id)} disabled={!typed[p.id]?.trim()}>Save</button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{p.label}. A profile link works too.</p>
                </div>
              )}
              {x.on && (
                <div className="mt-3 flex gap-3 text-xs">
                  {x.kind === "username" && <button className="text-slate-500 hover:text-paper" onClick={() => setAsking(x.id)}>Change</button>}
                  {x.kind === "github" && <a className="text-slate-500 hover:text-paper" href={start}>Switch account</a>}
                  <button className="text-slate-500 hover:text-red-600" onClick={() => x.kind === "composio" ? fetch(`/api/connect/composio/${x.id}`, { method: "DELETE" }).then(loadApps) : x.kind === "mcp" ? removeServer(x.serverId!) : disconnect(x.id)}>Disconnect</button>
                </div>
              )}
              {x.kind === "composio" && !x.on && apps?.ready && <p className="mt-3 text-[11px] text-slate-400">You&apos;ll sign in through Composio, our secure connection partner.</p>}
              <Note k={x.id} />
            </div>
          );
        })}
      </div>

      <h2 className="mb-4 mt-12 font-display text-xl font-bold">Add your own</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <h3 className="font-semibold">Resume or LinkedIn profile (PDF)</h3>
          <p className="mt-2 text-sm text-slate-600">Upload your resume, or your LinkedIn profile (on LinkedIn: More → Save to PDF). LinkedIn doesn&apos;t share work history with apps, so this is the way in. We keep the facts, not the file.</p>
          <div className="mt-3"><PdfUpload label="Upload PDF" onDone={(t, ok) => note("pdf", t, ok)} /></div>
          <Note k="pdf" />
        </Card>
        <Card>
          <h3 className="font-semibold">LinkedIn post</h3>
          <p className="mt-2 text-sm text-slate-600">Wrote about a project or win on LinkedIn? Paste the text and it becomes a fact your AI can use.</p>
          <textarea aria-label="LinkedIn post text" className={`${input} mt-3 min-h-20`} maxLength={480} value={post} onChange={e => setPost(e.target.value)} placeholder="Paste your post…" />
          <button className={`${btn} mt-2`} onClick={savePost} disabled={!post.trim()}>Save post</button>
          <Note k="post" />
        </Card>
      </div>

      <h2 id="custom" className="mt-12 scroll-mt-6 font-display text-xl font-bold">Custom connectors</h2>
      <p className="mb-4 mt-1 text-sm text-slate-500">Any app with an MCP server. Your AI gets its read-only tools unless you allow more in Settings → AI permissions.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {servers.filter(s => !MCP_APPS.some(m => m.url === s.url)).map(s => {
          const on = s.status === "connected";
          return (
            <div key={s.id} className={`flex flex-col rounded-2xl border bg-moss p-4 ${on ? "border-lime/25" : "border-amber-600/30"}`}>
              <div className="flex items-center gap-3">
                <AppIcon id="" name={s.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.name}</p>
                  <p className="truncate text-xs text-slate-500">{on ? `${s.tools.length} tools` : new URL(s.url).host}</p>
                </div>
                {on ? <span className="text-xs font-medium text-lime">✓ Active</span> : <button className={btnSm} onClick={() => signInServer(s.id)}>Sign in</button>}
              </div>
              <div className="mt-3 flex gap-3 text-xs">
                {on && <a href="/settings#permissions" className="text-slate-500 hover:text-paper">Permissions</a>}
                <button className="text-slate-500 hover:text-red-600" onClick={() => removeServer(s.id)}>Remove</button>
              </div>
            </div>
          );
        })}
        <div className="flex flex-col rounded-2xl border border-dashed border-paper/15 p-4 sm:col-span-2 lg:col-span-3">
          <p className="font-semibold">+ Add an MCP server</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
            <input aria-label="Connector name" className={input} placeholder="Name, e.g. Linear" maxLength={60} value={srv.name} onChange={e => setSrv(v => ({ ...v, name: e.target.value }))} />
            <input aria-label="MCP server URL" className={input} placeholder="https://mcp.example.com/mcp" value={srv.url} onChange={e => setSrv(v => ({ ...v, url: e.target.value }))} />
            <button className={btn} disabled={adding || !srv.name.trim() || !srv.url.trim()} onClick={addServer}>{adding ? "Connecting…" : "Add"}</button>
          </div>
          <input aria-label="API key (optional)" type="password" autoComplete="off" className={`${input} mt-2`} placeholder="API key or token (only if the server asks for one)" value={srv.apiKey} onChange={e => setSrv(v => ({ ...v, apiKey: e.target.value }))} />
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            Try:
            {[["DeepWiki", "https://mcp.deepwiki.com/mcp"], ["Context7", "https://mcp.context7.com/mcp"]].map(([n, u]) => (
              <button key={n} className="rounded-full px-2.5 py-1 ring-1 ring-paper/10 hover:text-lime hover:ring-lime/40" onClick={() => setSrv(v => ({ ...v, name: n, url: u }))}>{n}</button>
            ))}
            <span className="ml-auto">Public https:// only. Keys are encrypted and never shown again.</span>
          </div>
          <Note k="custom" />
        </div>
      </div>

    </>
  );
}

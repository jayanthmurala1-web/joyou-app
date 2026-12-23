"use client";
import { useEffect, useState } from "react";
import { Card, btn, btnGhost, input } from "@/components/ui";
import { KINDS } from "@/lib/facts";
import PdfUpload from "@/components/PdfUpload";

type Kind = (typeof KINDS)[number];
type Fact = { id: string; text: string; kind: Kind; source: { type: string }; editedByUser: boolean; private: boolean };
type Profile = { name?: string; phone?: string; city?: string; region?: string; country?: string; workAuth?: string; targetRoles?: string; links?: string[] };

const TITLES: Record<Kind, string> = { experience: "Experience", project: "Projects", skill: "Skills", education: "Education", achievement: "Achievements", post: "Posts" };

// Display only: "Role, Org (dates): did X" shows under a "Role, Org (dates)" heading. The stored text keeps the full context.
function splitHead(text: string) {
  const i = text.indexOf("): ");
  return i > 0 && i < 160 ? { head: text.slice(0, i + 1), body: text.slice(i + 3) } : { head: "", body: text };
}
function groupByHead(list: Fact[]) {
  const groups = new Map<string, { fact: Fact; body: string }[]>();
  for (const f of list) {
    const { head, body } = splitHead(f.text);
    const key = head || f.id; // facts without a heading stand alone
    groups.set(key, [...(groups.get(key) ?? []), { fact: f, body }]);
  }
  return [...groups].map(([key, items]) => ({ head: items[0].body === items[0].fact.text ? "" : key, items }));
}

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json" } });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `Request failed (${res.status})`);
  return res.status === 204 ? null : res.json();
}

export default function Brain() {
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [newText, setNewText] = useState("");
  const [newKind, setNewKind] = useState<Kind>("skill");
  const [busy, setBusy] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => { setError(""); try { await fn(); } catch (e) { setError((e as Error).message); } };

  useEffect(() => {
    run(async () => setFacts(await api("/api/facts")));
    api("/api/me/profile").then(setProfile).catch(() => setProfile({}));
  }, []);

  const save = (id: string) => run(async () => {
    const f: Fact = await api(`/api/facts/${id}`, { method: "PATCH", body: JSON.stringify({ text: draft }) });
    setFacts(fs => fs!.map(x => (x.id === id ? f : x)));
    setEditing(null);
  });
  const togglePrivate = (f: Fact) => run(async () => {
    const u: Fact = await api(`/api/facts/${f.id}`, { method: "PATCH", body: JSON.stringify({ private: !f.private }) });
    setFacts(fs => fs!.map(x => (x.id === f.id ? u : x)));
  });
  const remove = (id: string) => run(async () => {
    await api(`/api/facts/${id}`, { method: "DELETE" });
    setFacts(fs => fs!.filter(x => x.id !== id));
  });
  // Two-click delete: first click arms, second deletes. One misclick no longer loses a fact.
  const del = (id: string) => { if (confirming === id) { setConfirming(null); remove(id); } else setConfirming(id); };
  const importGithub = () => run(async () => {
    setBusy("import");
    try {
      const { imported } = await api("/api/import/github", { method: "POST" });
      setFacts(await api("/api/facts"));
      setError(imported ? "" : "No public, non-fork repos found on your GitHub.");
    } finally { setBusy(""); }
  });
  const add = () => run(async () => {
    if (!newText.trim()) return;
    const f: Fact = await api("/api/facts", { method: "POST", body: JSON.stringify({ text: newText, kind: newKind }) });
    setFacts(fs => [...fs!, f]);
    setNewText("");
  });

  const total = facts?.length ?? 0, hidden = facts?.filter(f => f.private).length ?? 0;
  const pillBtn = "rounded-full px-2.5 py-1 text-xs hover:bg-paper/10";
  const startEdit = (f: Fact) => { setEditing(f.id); setDraft(f.text); };

  const editor = (f: Fact) => (
    <div className="w-full space-y-2">
      <textarea aria-label="Edit fact" autoFocus className={input} value={draft} maxLength={500} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === "Escape" && setEditing(null)} />
      <div className="flex gap-2"><button className={btn} onClick={() => save(f.id)}>Save</button><button className={btnGhost} onClick={() => setEditing(null)}>Cancel</button></div>
    </div>
  );
  // Fade in on hover on desktop; always visible on touch screens and when focused by keyboard.
  const actions = (f: Fact) => (
    <div className="flex shrink-0 gap-1 transition md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
      <button className={`${pillBtn} text-lime`} onClick={() => startEdit(f)}>Edit</button>
      <button className={`${pillBtn} text-sage`} title={f.private ? "Let AI use this fact in resumes" : "Hide this fact from every AI and resume"} onClick={() => togglePrivate(f)}>{f.private ? "Make public" : "Make private"}</button>
      <button className={`${pillBtn} ${confirming === f.id ? "bg-red-900/50 text-red-200" : "text-red-300"}`} onBlur={() => setConfirming(null)} onClick={() => del(f.id)}>{confirming === f.id ? "Really delete?" : "Delete"}</button>
    </div>
  );

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pine via-moss to-night p-6 ring-1 ring-paper/[0.06] md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-lime/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-xl">
            <h1 className="flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-4xl">My facts <span aria-hidden className="text-lime">✦</span></h1>
            <p className="mt-1 text-sage">Everything Joyou knows about your work. Resumes can only use what&apos;s here, so keep it true.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button className={btn} disabled={!!busy} onClick={importGithub}>{busy === "import" ? "Importing…" : "Import from GitHub"}</button>
              <PdfUpload label="Upload resume (PDF)" onDone={async (msg, ok) => { setError(ok ? "" : msg); if (ok) setFacts(await api("/api/facts")); }} />
            </div>
          </div>
          {facts && (
            <dl className="flex gap-2">
              <div className="rounded-2xl bg-night/40 px-5 py-3 ring-1 ring-paper/[0.06]"><dt className="text-xs text-sage">Facts</dt><dd className="font-display text-2xl font-bold">{total}</dd></div>
              <div className="rounded-2xl bg-night/40 px-5 py-3 ring-1 ring-paper/[0.06]"><dt className="text-xs text-sage">Private</dt><dd className="font-display text-2xl font-bold">{hidden}</dd></div>
            </dl>
          )}
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl bg-red-900/40 px-4 py-3 text-sm text-red-200">{error}</p>}

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-8">
          {/* Add sits first: it's the main action and shouldn't hide under a long list. */}
          <Card>
            <h2 className="mb-3 font-semibold">Add a fact</h2>
            <div className="flex flex-wrap gap-2">
              <select aria-label="Kind" className={`${input} !w-40`} value={newKind} onChange={e => setNewKind(e.target.value as Kind)}>
                {KINDS.map(k => <option key={k} value={k}>{TITLES[k]}</option>)}
              </select>
              <input aria-label="Fact text" className={`${input} min-w-0 flex-1`} value={newText} maxLength={500} onChange={e => setNewText(e.target.value)}
                onKeyDown={e => e.key === "Enter" && add()} placeholder="e.g. Led a team of 3 to win a 2025 hackathon" />
              <button className={btn} onClick={add} disabled={!newText.trim()}>Add</button>
            </div>
          </Card>

          {facts === null && !error && <p className="text-sage">Loading…</p>}
          {facts?.length === 0 && <Card><p className="text-sage">No facts yet. Add one above, import from GitHub, or upload your resume.</p></Card>}

          {facts && KINDS.map(kind => {
            const list = facts.filter(f => f.kind === kind);
            if (!list.length) return null;
            return (
              <section key={kind} id={kind} className="scroll-mt-6">
                <h2 className="mb-3 flex items-baseline gap-2 font-display text-xl font-bold">{TITLES[kind]} <span className="text-sm font-normal text-sage">{list.length}</span></h2>
                {kind === "skill" ? (
                  <Card className="!p-4">
                    {editing && list.some(f => f.id === editing) && <div className="mb-3">{editor(list.find(f => f.id === editing)!)}</div>}
                    <ul className="flex flex-wrap gap-2">
                      {list.map(f => (
                        <li key={f.id} className={`flex items-center gap-0.5 rounded-full py-1 pl-3 pr-1 text-sm ring-1 ${f.private ? "bg-night/40 ring-paper/[0.06]" : "bg-fern/20 ring-fern/30"}`}>
                          <button className={`hover:text-lime ${f.private ? "text-sage/60 line-through" : ""}`} title="Edit" onClick={() => startEdit(f)}>{f.text}</button>
                          <button aria-label={f.private ? `Make ${f.text} public` : `Make ${f.text} private`} title={f.private ? "Private: hidden from AI. Click to let AI use it" : "Hide this skill from AI"} className="rounded-full p-1 text-sage/70 hover:text-paper" onClick={() => togglePrivate(f)}><svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="5" y="11" width="14" height="9" rx="2" /><path d={f.private ? "M8 11V8a4 4 0 0 1 8 0v3" : "M8 11V8a4 4 0 0 1 7.5-2"} /></svg></button>
                          <button aria-label={confirming === f.id ? `Confirm delete ${f.text}` : `Delete ${f.text}`} onBlur={() => setConfirming(null)} className={`rounded-full px-1.5 ${confirming === f.id ? "bg-red-900/60 text-xs text-red-200" : "text-sage/70 hover:bg-red-900/40 hover:text-red-200"}`} onClick={() => del(f.id)}>{confirming === f.id ? "Delete?" : "✕"}</button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {groupByHead(list).map(({ head, items }) => (
                      <Card key={head || items[0].fact.id} className="!p-4">
                        {head && <h3 className="mb-2 font-semibold">{head}</h3>}
                        <ul className="space-y-0.5">
                          {items.map(({ fact: f, body }) => (
                            <li key={f.id} className="group -mx-2 rounded-xl px-2 py-1.5 hover:bg-paper/[0.03]">
                              {editing === f.id ? editor(f) : (
                                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                                  <div className={`flex min-w-[min(100%,18rem)] flex-1 gap-2 ${f.private ? "text-sage/60" : ""}`}>
                                    {head && <span aria-hidden className="text-lime">•</span>}
                                    <div>
                                      <span>{body}</span>
                                      <span className="ml-2 inline-flex flex-wrap gap-1 align-middle text-[11px]">
                                        <span className="rounded-full bg-paper/[0.08] px-2 py-0.5 text-sage">{f.source.type.replace(/_/g, " ")}</span>
                                        {f.editedByUser && <span className="rounded-full bg-lime/10 px-2 py-0.5 text-lime">edited</span>}
                                        {f.private && <span className="rounded-full bg-[#5b4a1f]/60 px-2 py-0.5 text-[#f5ddb0]">🔒 private</span>}
                                      </span>
                                    </div>
                                  </div>
                                  {actions(f)}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          {profile && (
            <Card>
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{profile.name || "Your profile"}</h2>
                <a href="/onboarding" className="shrink-0 text-sm text-lime hover:underline">Edit</a>
              </div>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div><dt className="text-xs text-sage/80">Location · phone</dt><dd>{[[profile.city, profile.region, profile.country].filter(Boolean).join(", "), profile.phone].filter(Boolean).join(" · ") || <span className="text-sage">Not set</span>}</dd></div>
                {profile.targetRoles && <div><dt className="text-xs text-sage/80">Looking for</dt><dd>{profile.targetRoles}</dd></div>}
                {profile.workAuth && <div><dt className="text-xs text-sage/80">Work authorization <span className="text-sage/60">(never on resumes)</span></dt><dd>{profile.workAuth}</dd></div>}
                {!!profile.links?.length && <div><dt className="text-xs text-sage/80">Links</dt><dd>{profile.links.map(l => <p key={l} className="truncate text-lime" title={l}>{l}</p>)}</dd></div>}
              </dl>
            </Card>
          )}
          {!!facts?.length && (
            <Card>
              <h2 className="mb-2 font-semibold">Jump to</h2>
              <nav className="space-y-0.5 text-sm">
                {KINDS.filter(k => facts.some(f => f.kind === k)).map(k => (
                  <a key={k} href={`#${k}`} className="flex justify-between rounded-lg px-2 py-1.5 hover:bg-paper/[0.05]">{TITLES[k]}<span className="text-sage">{facts.filter(f => f.kind === k).length}</span></a>
                ))}
              </nav>
            </Card>
          )}
          <p className="px-1 text-xs text-sage/70">🔒 Private facts are hidden from every AI and never appear on a resume.</p>
        </aside>
      </div>
    </div>
  );
}

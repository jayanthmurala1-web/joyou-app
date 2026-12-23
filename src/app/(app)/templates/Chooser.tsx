"use client";
import { useState } from "react";
import FitResume from "@/components/FitResume";
import { Card, btn, input } from "@/components/ui";
import type { Resume } from "@/lib/types";
import { ACCENTS, DEFAULT_CUSTOM, MAX_EXTRAS, TEMPLATES, extraIndex, type Custom, type Section, type Slot } from "@/lib/templates";

const LABEL: Record<Section, string> = { summary: "Summary", skills: "Skills", experience: "Experience", projects: "Projects", education: "Education", achievements: "Achievements" };
const OPTIONS = [
  ["header", "Header", [["center", "Centered name"], ["left", "Big name left"], ["split", "Name left, contact right"], ["band", "Colored band"]]],
  ["heading", "Section headings", [["rule", "Small caps + line"], ["side", "Side bar"], ["bar", "Shaded strip"], ["caps", "Spaced capitals"], ["thick", "Thick underline"], ["double", "Double line"]]],
  ["font", "Font", [["serif", "Georgia"], ["sans", "Inter"], ["garamond", "Garamond"]]],
  ["density", "Spacing", [["normal", "Normal"], ["compact", "Compact"]]],
  ["dates", "Dates", [["right", "Right-aligned"], ["below", "Below the title"]]],
] as [keyof Custom, string, [string, string][]][];

export default function Chooser({ resume, initial, initialCustom }: { resume: Resume; initial: string; initialCustom?: Custom }) {
  const [chosen, setChosen] = useState(initial);
  const [custom, setCustom] = useState<Custom>({ ...DEFAULT_CUSTOM, ...initialCustom });
  const [newSection, setNewSection] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(initial === "custom");
  const [saving, setSaving] = useState("");

  const save = async (id: string, c?: Custom) => {
    setSaving(id);
    const res = await fetch("/api/me/template", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ templateId: id, custom: c }) }).catch(() => null);
    setSaving("");
    if (res?.ok) { setChosen(id); setError(""); setSaved(!!c); } else setError("Couldn't save. Check your connection and try again.");
  };
  const move = (i: number, d: -1 | 1) => {
    setSaved(false);
    setCustom(c => { const order = [...c.order]; [order[i], order[i + d]] = [order[i + d], order[i]]; return { ...c, order }; });
  };
  const set = <K extends keyof Custom>(k: K, v: Custom[K]) => { setSaved(false); setCustom(c => ({ ...c, [k]: v })); };
  const label = (slot: Slot) => (extraIndex(slot) >= 0 ? custom.extras[extraIndex(slot)] : LABEL[slot as Section]);
  const addSection = () => {
    const title = newSection.trim();
    if (!title || custom.extras.length >= MAX_EXTRAS || custom.extras.some(t => t.toLowerCase() === title.toLowerCase())) return;
    setSaved(false);
    setCustom(c => ({ ...c, extras: [...c.extras, title], order: [...c.order, `extra:${c.extras.length}` as Slot] }));
    setNewSection("");
  };
  // Removing a section renumbers the later ones so order and extras stay in sync.
  const removeSection = (n: number) => {
    setSaved(false);
    setCustom(c => ({
      ...c, extras: c.extras.filter((_, i) => i !== n),
      order: c.order.filter(s => extraIndex(s) !== n).map(s => { const i = extraIndex(s); return i > n ? (`extra:${i - 1}` as Slot) : s; }),
    }));
  };

  const h3 = "mb-2 text-xs font-semibold uppercase tracking-wider text-sage/80";

  return (
    <div className="space-y-10">
      {error && <p role="alert" className="rounded-xl bg-red-900/40 px-4 py-3 text-sm text-red-200">{error}</p>}

      <section>
        <h2 className="mb-4 font-display text-2xl font-bold">Ready-made</h2>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {TEMPLATES.map(t => {
            const on = chosen === t.id;
            return (
              // Whole card is clickable (a div: the preview holds links, which can't sit inside a <button>). The inner button serves keyboards.
              <div key={t.id} onClick={() => !on && !saving && save(t.id)}
                className={`group flex cursor-pointer flex-col rounded-2xl p-3 ring-1 transition ${on ? "cursor-default bg-lime/[0.07] ring-2 ring-lime" : "bg-moss/60 ring-paper/[0.06] hover:ring-lime/40"}`}>
                <div className="pointer-events-none overflow-hidden rounded-xl"><FitResume resume={{ ...resume, templateId: t.id }} max={0.36} /></div>
                <div className="mt-3 flex items-start justify-between gap-3 px-1">
                  <div>
                    <h3 className="font-semibold">{t.name}</h3>
                    <p className="text-xs text-sage">{t.note}</p>
                    <p className="mt-1 text-xs text-sage/70">Best for: {t.bestFor}</p>
                  </div>
                  <button aria-pressed={on} aria-label={on ? `${t.name} is in use` : `Use ${t.name}`} disabled={on || !!saving}
                    onClick={e => { e.stopPropagation(); save(t.id); }}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${on ? "bg-lime text-night" : "bg-paper/[0.08] text-paper group-hover:bg-paper/15"}`}>
                    {on ? "✓ In use" : saving === t.id ? "Saving…" : "Use"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold">Build your own</h2>
            <p className="text-sm text-sage">Only ATS-safe options: no columns, icons or photos.</p>
          </div>
          {chosen === "custom" && <span className="rounded-full bg-lime px-3 py-1 text-xs font-semibold text-night">✓ In use</span>}
        </div>
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <Card className="space-y-6">
            <div>
              <h3 className={h3}>Section order</h3>
              <ol className="space-y-1.5">
                {custom.order.map((sec, i) => (
                  <li key={sec} className="flex items-center justify-between rounded-xl bg-night/40 px-3 py-1.5 text-sm ring-1 ring-paper/[0.06]">
                    <span><span className="mr-2 text-sage/60">{i + 1}</span>{label(sec)} {extraIndex(sec) >= 0 && <span className="ml-1 rounded-full bg-lime/10 px-1.5 text-[11px] text-lime">yours</span>}</span>
                    <span className="flex gap-0.5">
                      <button aria-label={`Move ${label(sec)} up`} disabled={i === 0} className="rounded-full px-2 hover:bg-paper/10 disabled:opacity-25" onClick={() => move(i, -1)}>↑</button>
                      <button aria-label={`Move ${label(sec)} down`} disabled={i === custom.order.length - 1} className="rounded-full px-2 hover:bg-paper/10 disabled:opacity-25" onClick={() => move(i, 1)}>↓</button>
                      {extraIndex(sec) >= 0 && <button aria-label={`Remove ${label(sec)}`} className="rounded-full px-2 text-red-300 hover:bg-red-900/40" onClick={() => removeSection(extraIndex(sec))}>✕</button>}
                    </span>
                  </li>
                ))}
              </ol>
              {custom.extras.length < MAX_EXTRAS && (
                <div className="mt-2 flex gap-2">
                  <input aria-label="New section name" className={input} maxLength={40} placeholder="Add a section, e.g. Certifications" value={newSection}
                    onChange={e => setNewSection(e.target.value.replace(/[^A-Za-z0-9 &/+.,()-]/g, ""))} onKeyDown={e => e.key === "Enter" && addSection()} />
                  <button className="shrink-0 rounded-full bg-paper/[0.08] px-4 text-sm hover:bg-paper/15 disabled:opacity-40" onClick={addSection} disabled={!newSection.trim()}>Add</button>
                </div>
              )}
              <p className="mt-1.5 text-xs text-sage/70">Your AI fills your sections from your facts. Up to {MAX_EXTRAS}.</p>
            </div>

            {/* Chips instead of dropdowns: every choice is visible and one click away. */}
            {OPTIONS.map(([key, title, opts]) => (
              <fieldset key={key}>
                <legend className={h3}>{title}</legend>
                <div className="flex flex-wrap gap-1.5">
                  {opts.map(([v, t]) => (
                    <button key={v} aria-pressed={custom[key] === v} onClick={() => set(key, v as never)}
                      className={`rounded-full px-3 py-1 text-xs ring-1 transition ${custom[key] === v ? "bg-lime font-semibold text-night ring-lime" : "ring-paper/15 hover:ring-lime/50"}`}>{t}</button>
                  ))}
                </div>
              </fieldset>
            ))}

            <fieldset>
              <legend className={h3}>Accent color</legend>
              <div className="flex gap-2">
                {(Object.keys(ACCENTS) as Custom["accent"][]).map(a => (
                  <button key={a} aria-label={`Accent ${a}`} aria-pressed={custom.accent === a} title={a} onClick={() => set("accent", a)} style={{ background: ACCENTS[a] }}
                    className={`size-8 rounded-full ring-offset-2 ring-offset-moss transition ${custom.accent === a ? "ring-2 ring-lime" : "hover:scale-110"}`} />
                ))}
              </div>
            </fieldset>

            <button className={`${btn} w-full`} disabled={!!saving} onClick={() => save("custom", custom)}>
              {saving === "custom" ? "Saving…" : chosen === "custom" && saved ? "Saved ✓" : chosen === "custom" ? "Save changes" : "Use my custom template"}
            </button>
          </Card>
          {/* Preview stays in view while you change options. */}
          <div className="lg:sticky lg:top-6 lg:self-start">
            <p className="mb-2 text-xs text-sage">Live preview</p>
            <div className="overflow-hidden rounded-2xl ring-1 ring-paper/[0.08]"><FitResume resume={{ ...resume, templateId: "custom", custom }} max={0.62} placeholders /></div>
          </div>
        </div>
      </section>
    </div>
  );
}

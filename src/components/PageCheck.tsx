"use client";
import { useEffect, useState } from "react";

// Checks the rendered resume before download: one page and body text >= 9.5pt.
// Measures the real page in the browser (the PDF is the browser's print of this same HTML).
// Bottom margin: the page padding (5% of the width, about 30pt) is always kept clear, and any content pushing into it
// counts as overflow, so the one-page check covers the margin rule too.
const MIN_PT = 9.5;

const MIN_FILL = 80; // % of the page's writing area; below this the page looks empty

type Result = { overflowPct: number; minPt: number; fillPct: number };

function measure(article: HTMLElement): Result {
  // scrollHeight/clientHeight/offsetHeight are layout px, unaffected by the preview's zoom.
  const overflowPct = Math.max(0, Math.ceil(((article.scrollHeight - article.clientHeight) / article.clientHeight) * 100));
  const body = [...article.querySelectorAll<HTMLElement>("li, p")].filter(e => e.textContent?.trim());
  const px = body.length ? Math.min(...body.map(e => parseFloat(getComputedStyle(e).fontSize))) : 0;
  // Fill = real content height (not the stretchy spacers ResumeView adds) over the area inside the page margins.
  const cs = getComputedStyle(article);
  const area = article.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const boxes = [...article.children].flatMap(c => (c.classList.contains("contents") ? [...c.children] : [c])) as HTMLElement[];
  const used = boxes.filter(b => !b.hasAttribute("data-spacer")).reduce((n, b) => n + b.offsetHeight, 0);
  return { overflowPct, minPt: Math.round(px * 0.75 * 10) / 10, fillPct: area > 0 ? Math.min(100, Math.round((used / area) * 100)) : 100 }; // 1px = 0.75pt
}

export default function PageCheck({ target }: { target: string }) {
  const [r, setR] = useState<Result | null>(null);
  useEffect(() => {
    const article = document.querySelector<HTMLElement>(`#${target} article`);
    if (!article) return;
    const run = () => setR(measure(article));
    run();
    const mo = new MutationObserver(run); // re-check as the user edits
    mo.observe(article, { subtree: true, childList: true, characterData: true, attributes: true });
    document.fonts?.ready.then(run); // web fonts change line wrapping
    return () => mo.disconnect();
  }, [target]);
  if (!r) return null;

  const items = [
    { ok: r.overflowPct === 0, good: "One page", bad: `Runs about ${r.overflowPct}% past one page, and text past the edge is cut off. Remove a bullet or section instead of shrinking the font.` },
    { ok: r.minPt >= MIN_PT, good: `Body text ${r.minPt} pt`, bad: `Body text is ${r.minPt} pt. Use at least ${MIN_PT} pt.` },
    { ok: r.fillPct >= MIN_FILL, good: `Page ${r.fillPct}% full`, bad: `Page is only ${r.fillPct}% full. Add facts (work history, projects, results) in Joyou, then ask your AI to rebuild this resume. Don't pad it.` },
  ];
  const allOk = items.every(i => i.ok);
  return (
    <div role="status" data-testid="page-check" data-ok={allOk} className={`rounded-lg p-3 text-sm ${allOk ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
      <p className="mb-1 font-semibold">{allOk ? "Ready to download" : "Fix before you download"}</p>
      <ul className="space-y-0.5">{items.map(i => <li key={i.good}>{i.ok ? "✓" : "✗"} {i.ok ? i.good : i.bad}</li>)}</ul>
    </div>
  );
}

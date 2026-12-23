import type { Resume } from "@/lib/types";
import { ACCENTS, extraIndex, layoutFor, type Design, type Section } from "@/lib/templates";
import { linkLabel, linkText } from "@/lib/cv";

// Real links: clickable on screen and in the browser's PDF. Only https and mailto, so stored text can't become script.
const href = (u: string) => (/^mailto:/i.test(u) ? u : /^https:\/\//i.test(u) ? u : /^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(u) ? `https://${u}` : null);
function A({ url, children }: { url: string; children?: React.ReactNode }) {
  const h = href(url);
  return h ? <a href={h} target="_blank" rel="noopener noreferrer" className="underline decoration-1 underline-offset-2" style={{ color: "inherit" }}>{children ?? linkText(url)}</a> : <>{children ?? url}</>;
}
/** "8.1/10" -> "CGPA: 8.1/10", "3.6" -> "GPA: 3.6", "85%" stays. Already-labelled grades are left alone. */
const gradeText = (g: string) => (/[a-z]/i.test(g) || g.includes("%") ? g : /\/\s*10\b/.test(g) || Number(g) > 4.5 ? `CGPA: ${g}` : `GPA: ${g}`);
/** One contact item: email -> mailto, web address -> link, anything else (phone, city) plain. */
const ContactItem = ({ x }: { x: string }) => (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(x) ? <A url={`mailto:${x}`}>{x}</A> : href(x) && !/\s/.test(x) ? <A url={x} /> : <>{x}</>);
const Contact = ({ r, sep = "  |  " }: { r: Resume; sep?: string }) => <>{r.contact.map((x, i) => <span key={x}>{i > 0 && sep}<ContactItem x={x} /></span>)}</>;

// A4 resume. Every design keeps the body as one column of real text (ATS-safe);
// colours come only from the fixed ACCENTS list and are applied inline.
const FONT: Record<Design["font"], React.CSSProperties> = {
  serif: { fontFamily: "Georgia, Cambria, 'Times New Roman', serif" },
  sans: { fontFamily: "Inter, 'Helvetica Neue', Arial, sans-serif" },
  garamond: { fontFamily: "Garamond, 'EB Garamond', 'Times New Roman', serif" },
};

function Heading({ d, children }: { d: Design; children: React.ReactNode }) {
  const c = ACCENTS[d.accent];
  const base = "mt-2 mb-0.5 font-bold";
  switch (d.heading) {
    case "rule": return <h2 className={`${base} pb-0.5 text-[11pt]`} style={{ color: c, borderBottom: `1px solid ${c}`, fontVariant: "small-caps", letterSpacing: "0.04em" }}>{children}</h2>;
    case "side": return <h2 className={`${base} pl-2 text-[10.5pt] uppercase tracking-wide`} style={{ color: c, borderLeft: `4px solid ${c}` }}>{children}</h2>;
    case "bar": return <h2 className={`${base} px-2 py-0.5 text-[9.5pt] uppercase tracking-wide`} style={{ color: c, background: "#eef1f5" }}>{children}</h2>;
    case "caps": return <h2 className={`${base} mt-3 text-[9.5pt] font-semibold uppercase`} style={{ color: c, letterSpacing: "0.2em" }}>{children}</h2>;
    case "thick": return <h2 className={`${base} pb-0.5 text-[10.5pt] uppercase`} style={{ color: c, borderBottom: `3px solid ${c}` }}>{children}</h2>;
    case "double": return <h2 className={`${base} pb-0.5 text-[11.5pt]`} style={{ color: c, borderBottom: `3px double ${c}` }}>{children}</h2>;
  }
}

function Header({ d, r }: { d: Design; r: Resume }) {
  const c = ACCENTS[d.accent];
  const contact = <Contact r={r} />;
  switch (d.header) {
    case "center": return (
      <header className="text-center">
        <h1 className="text-[22pt] font-bold leading-tight">{r.name}</h1>
        <div className="font-semibold">{r.headline}</div>
        <div className="text-[9pt] text-slate-600">{contact}</div>
      </header>);
    case "left": return (
      <header>
        <h1 className="text-[26pt] font-bold leading-tight" style={{ color: c }}>{r.name}</h1>
        <div className="font-semibold">{r.headline}</div>
        <div className="text-[9pt] text-slate-600">{contact}</div>
      </header>);
    case "split": return (
      <header className="flex items-end justify-between gap-4 pb-1" style={{ borderBottom: `2px solid ${c}` }}>
        <div><h1 className="text-[20pt] font-bold leading-tight">{r.name}</h1><div className="font-semibold" style={{ color: c }}>{r.headline}</div></div>
        <div className="text-right text-[8.5pt] text-slate-600">{r.contact.map(x => <div key={x}><ContactItem x={x} /></div>)}</div>
      </header>);
    case "band": return (
      <header className="-mx-[6%] -mt-[5%] mb-2 px-[6%] py-[4%] text-white" style={{ background: c }}>
        <h1 className="text-[24pt] font-bold leading-tight">{r.name}</h1>
        <div className="font-semibold opacity-90">{r.headline}</div>
        <div className="text-[9pt] opacity-80">{contact}</div>
      </header>);
  }
}

// zoom shrinks the real A4-width page for thumbnails and side-by-side previews.
// placeholders: show empty user-defined sections (template previews) instead of hiding them.
export default function ResumeView({ resume: r, zoom, placeholders }: { resume: Resume; zoom?: number; placeholders?: boolean }) {
  const { design: d, order, extras } = layoutFor(r.templateId, r.custom);
  const size = d.density === "compact" ? "text-[9.5pt] leading-[1.15]" : "text-[9.8pt] leading-[1.22]";
  const H2 = ({ children }: { children: React.ReactNode }) => <Heading d={d}>{children}</Heading>;
  const Li = ({ b, kind = "achievement" }: { b: Resume["projects"][number]["bullets"][number]; kind?: "achievement" | "experience" }) =>
    <li>{b.text}{b.link && <> <A url={b.link}>{linkLabel(b.link, kind)}</A></>}</li>;
  const Line = ({ left, when }: { left: React.ReactNode; when: string }) => d.dates === "right"
    ? <div className="flex justify-between gap-3"><span>{left}</span><i className="whitespace-nowrap">{when}</i></div>
    : <div><div>{left}</div><div className="text-[8.5pt] text-slate-500">{when}</div></div>;

  // Each section renders only when it has content, so the order never leaves empty headings.
  const sections: Record<Section, React.ReactNode> = {
    summary: r.summary && <><H2>Summary</H2><p>{r.summary}</p></>,
    skills: r.skills.length > 0 && <><H2>Technical Skills</H2>{r.skills.map(k => <div key={k.label}><b>{k.label}:</b> {k.items}</div>)}</>,
    experience: r.experience.length > 0 && <>
      <H2>Experience</H2>
      {r.experience.map((e, i) => (
        <div key={i} className="mt-1">
          <Line left={<><b>{e.title}</b>, <i>{e.org}</i>{e.link && <> | <A url={e.link}>{linkLabel(e.link, "experience")}</A></>}</>} when={e.when} />
          {e.where && <div className="text-[8.5pt] italic text-slate-600">{e.where}</div>}
          <ul className="list-disc pl-5">{e.bullets.map((b, j) => <Li key={j} b={b} kind="experience" />)}</ul>
        </div>
      ))}
    </>,
    projects: r.projects.length > 0 && <>
      <H2>Projects</H2>
      {r.projects.map((p, i) => (
        <div key={i} className="mt-1">
          <div className="flex justify-between gap-3"><span><b>{p.name}</b>{p.links?.map(l => <span key={l}> | <A url={l}>{linkLabel(l, "project")}</A></span>)}</span>{!p.links?.length && p.tech && <i className="text-slate-600">{p.tech}</i>}</div>
          <ul className="list-disc pl-5">{p.bullets.map((b, j) => <Li key={j} b={b} />)}</ul>
        </div>
      ))}
    </>,
    education: r.education.length > 0 && <>
      <H2>Education</H2>
      {r.education.map((e, i) => <div key={i} className="mt-0.5"><Line left={<b>{e.school}</b>} when={e.when} />
        {(e.degree || e.grade) && <div>{[e.degree, e.grade && gradeText(e.grade)].filter(Boolean).join(" | ")}</div>}</div>)}
    </>,
    achievements: !!r.achievements?.length && <><H2>Achievements</H2><ul className="list-disc pl-5">{r.achievements.map((b, j) => <Li key={j} b={b} />)}</ul></>,
  };

  return (
    <article style={{ ...FONT[d.font], ...(zoom ? { width: "210mm", zoom } : {}) }}
      className={`paper mx-auto flex aspect-[210/297] w-full max-w-[210mm] flex-col overflow-hidden bg-white px-[6%] py-[5%] text-[#1a1a1a] shadow-lg ${size}`}>
      <Header d={d} r={r} />
      {order.map(k => {
        const i = extraIndex(k);
        const s = i < 0 ? null : r.extraSections?.find(x => x.title.toLowerCase() === extras[i]?.toLowerCase());
        const body = i < 0 ? sections[k as Section]
          : s?.bullets.length ? <><H2>{s.title}</H2><ul className="list-disc pl-5">{s.bullets.map((b, j) => <li key={j}>{b.text}</li>)}</ul></>
          : placeholders ? <><H2>{extras[i]}</H2><p className="italic text-slate-400">Your AI fills this from your facts.</p></> : null;
        if (!body) return null;
        // A short resume spreads its sections down the page (up to 14pt extra per gap) instead of leaving one empty block at the bottom.
        return <div key={k} className="contents"><div data-spacer aria-hidden className="max-h-[14pt] min-h-0 grow" /><div>{body}</div></div>;
      })}
    </article>
  );
}

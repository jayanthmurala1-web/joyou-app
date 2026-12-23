"use client";
// The public homepage: living aurora hero, a demo that proves every resume line cites a fact,
// working permission switches and a draggable tracker. All demo data is example data.
import Link from "next/link";
import { useEffect, useRef } from "react";
import Logo from "@/components/Logo";
import "./landing.css";

const Bang = () => (
  <svg viewBox="0 0 512 512" aria-hidden="true">
    <path fill="#C6F432" transform="translate(211.78 362.755) rotate(10 44.22 -106.755)" d="M60.1-69.3L23.4-69.3L12.5-217.8L71.0-217.8L60.1-69.3ZM43.9 4.3L43.9 4.3Q27.1 4.3 18.6-3.0Q10.2-10.2 10.2-25.4L10.2-25.4Q10.2-40.9 18.6-48.2Q27.1-55.4 43.9-55.4L43.9-55.4Q61.1-55.4 69.6-48.2Q78.2-40.9 78.2-25.4L78.2-25.4Q78.2 4.3 43.9 4.3Z" />
  </svg>
);

const NOTES = [["now", "3 new jobs match you. All checked open this morning."], ["2m", "Your resume for Backend Engineer is ready. Every line cites a fact."], ["1h", "You got the interview! 🎉"]];
const TICK = ["192 career boards read", "Closed jobs removed within hours", "Open tech jobs in India", "Every resume line cites a fact", "Private facts stay hidden from every AI", "You press Submit, never the AI"];
const FACTS: Record<string, string> = {
  f_8c21: "Cut checkout latency 38% with a Redis price cache (GitHub: shop-api)",
  f_19ad: "Built GitHub OAuth sign-in used by 2,000 students (club app)",
  f_77e0: "Wrote a Go job queue handling 40k tasks/day (internship)",
  f_3b10: "React dashboard with 30+ charts, cut load time 2.1s → 0.8s",
  f_5d42: "Trained a text classifier, F1 0.91, published notebook",
  f_a901: "TA for Data Structures, 120 students (university)",
};
const SCEN = [
  { chip: "Backend jobs in Bengaluru", q: "Find backend jobs in Bengaluru that fit my Go work.",
    jobs: [["Backend Engineer", "fintech · Bengaluru · hybrid", "checked 2h ago"], ["Platform Engineer", "dev tools · Bengaluru", "checked 2h ago"], ["Software Engineer II", "health · Pune · hybrid", "checked 5h ago"]],
    lines: [["Built a Go job queue that handles 40,000 tasks a day", "f_77e0"], ["Cut checkout latency 38% by caching prices in Redis", "f_8c21"], ["Shipped GitHub OAuth sign-in used by 2,000 students", "f_19ad"]] },
  { chip: "Remote frontend roles, React", q: "Any remote frontend roles that use React?",
    jobs: [["Frontend Engineer", "design tools · remote India", "checked 1h ago"], ["Software Engineer, Web", "edtech · remote India", "checked 3h ago"], ["UI Engineer", "analytics · remote India", "checked 6h ago"]],
    lines: [["Built a React dashboard with 30+ charts and cut load time from 2.1s to 0.8s", "f_3b10"], ["Shipped GitHub OAuth sign-in used by 2,000 students", "f_19ad"], ["Taught data structures to 120 students as a TA", "f_a901"]] },
  { chip: "Entry-level ML jobs in Hyderabad", q: "Entry-level machine learning jobs in Hyderabad?",
    jobs: [["ML Engineer, Entry Level", "AI infra · Hyderabad", "checked 2h ago"], ["Applied Scientist I", "marketplace · Bengaluru", "checked 4h ago"], ["Data Scientist, Early Career", "health · Mumbai", "checked 7h ago"]],
    lines: [["Trained a text classifier to 0.91 F1 and published the notebook", "f_5d42"], ["Built a Go job queue that handles 40,000 tasks a day", "f_77e0"], ["Taught data structures to 120 students as a TA", "f_a901"]] },
];
const PERMS = [["read", "Read", "Search and read emails", true, false], ["draft", "Create & edit", "Write drafts for you to review", false, false], ["send", "Send", "Send email in your name", false, true], ["delete", "Delete", "Remove emails", false, true]] as const;
const MSG: Record<string, [string, string]> = { read: ["AI can read your inbox again", "AI can no longer read your inbox"], draft: ["AI drafted a follow-up to a recruiter (not sent)", "Drafting turned off"], send: ["Sending turned on. Your AI can now email in your name", "Sending turned off"], delete: ["Deleting turned on. Use with care", "Deleting turned off"] };
const COLS = [["applied", "Applied", [["Platform Engineer", "dev tools · Bengaluru"], ["Software Engineer II", "health · remote India"]]], ["interview", "Interview", [["Backend Engineer", "fintech · Bengaluru"]]], ["offer", "Offer", []]] as const;
const FAQ = [
  ["Do I need Claude or ChatGPT?", "Connect the one you already use. Joyou gives it your facts and live jobs, and you approve what it can do."],
  ["Will the AI make things up on my resume?", "Joyou makes that hard. Every line must cite one of your facts, and a line with no fact, or with numbers the fact doesn't have, is rejected. The editor shows the fact under each line, so check the wording before you send it."],
  ["How do you know a job is still open?", "We read jobs straight from 192 companies' own career boards and check again every 6 hours. When a job leaves the board, it leaves Joyou."],
  ["Is it only for India?", "Yes, for now. Joyou finds jobs in India first. Other countries come later."],
];

export default function Landing({ signedIn = false }: { signedIn?: boolean }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const R = root.current!;
    const off: (() => void)[] = [];
    let alive = true;
    const on = (t: EventTarget, ev: string, fn: EventListenerOrEventListenerObject, o?: AddEventListenerOptions) => { t.addEventListener(ev, fn, o); off.push(() => t.removeEventListener(ev, fn)); };
    const later = (fn: () => void, ms: number) => { const h = setTimeout(fn, ms); off.push(() => clearTimeout(h)); };
    const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = R) => r.querySelector(s) as T;
    const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = R) => [...r.querySelectorAll(s)] as T[];
    const sleep = (ms: number) => new Promise(r => setTimeout(r, RM ? 0 : ms));
    R.classList.add("js");

    // Living aurora (WebGL). Falls back to the CSS gradient if WebGL is missing.
    const sky = $<HTMLCanvasElement>(".sky"), gl = sky.getContext("webgl");
    if (gl) {
      const fs = `precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.02;a*=.5;}return v;}
      void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.)*1.6;
        vec2 q=vec2(fbm(p+t*.05),fbm(p+vec2(5.2,1.3)-t*.04));float f=fbm(p+2.4*q+(m-.5)*.8);
        float band=smoothstep(.15,.0,abs(uv.y-(.55+.25*sin(uv.x*3.1+t*.15+f*2.))-.1*f));
        vec3 night=vec3(.059,.082,.067),moss=vec3(.102,.141,.11),sage=vec3(.784,.796,.612),fern=vec3(.18,.54,.29);
        vec3 col=mix(night,moss,f);col=mix(col,fern,smoothstep(.45,.85,f)*.75*uv.x);col=mix(col,sage,band*(1.-uv.x*.7)*.85);
        col+=fern*.35*smoothstep(.5,0.,distance(uv,m))*.6;col+=(h(gl_FragCoord.xy+t)-.5)*.09;gl_FragColor=vec4(col,1.);}`;
      const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const pr = gl.createProgram()!;
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}")); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
      if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
        gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const ur = gl.getUniformLocation(pr, "r"), ut = gl.getUniformLocation(pr, "t"), um = gl.getUniformLocation(pr, "m");
        let mx = .3, my = .6, tx = .3, ty = .6, visible = true;
        on(window, "pointermove", e => { const b = sky.getBoundingClientRect(), p = e as PointerEvent; tx = (p.clientX - b.left) / b.width; ty = 1 - (p.clientY - b.top) / b.height; });
        const vis = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); vis.observe(sky); off.push(() => vis.disconnect());
        const size = () => { const d = Math.min(devicePixelRatio, 1.5) * .6; sky.width = sky.clientWidth * d; sky.height = sky.clientHeight * d; gl.viewport(0, 0, sky.width, sky.height); };
        size(); on(window, "resize", size);
        const t0 = performance.now();
        const frame = (now: number) => { if (!alive) return;
          if (visible) { mx += (tx - mx) * .04; my += (ty - my) * .04; gl.uniform2f(ur, sky.width, sky.height); gl.uniform1f(ut, RM ? 8 : (now - t0) / 1000); gl.uniform2f(um, mx, my); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
          if (!RM) requestAnimationFrame(frame); };
        requestAnimationFrame(frame);
      }
    }

    // Confetti of lime "!".
    const fx = $<HTMLCanvasElement>(".fx"), ctx = fx.getContext("2d")!;
    type P = { x: number; y: number; vx: number; vy: number; r: number; vr: number; life: number; c: string; bang: boolean; sz: number };
    let parts: P[] = [], running = false;
    const fit = () => { fx.width = innerWidth * devicePixelRatio; fx.height = innerHeight * devicePixelRatio; }; fit(); on(window, "resize", fit);
    const tickFx = () => {
      if (!alive) return; const d = devicePixelRatio; ctx.clearRect(0, 0, fx.width, fx.height); parts = parts.filter(p => p.life > 0);
      for (const p of parts) { p.vy += .32; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= .012;
        ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.translate(p.x * d, p.y * d); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.bang) { ctx.font = `800 ${p.sz * 2 * d}px sans-serif`; ctx.fillText("!", 0, 0); } else ctx.fillRect(-p.sz * d / 2, -p.sz * d / 4, p.sz * d, p.sz * d / 2);
        ctx.restore(); }
      if (parts.length) requestAnimationFrame(tickFx); else running = false; };
    const burst = (x: number, y: number, n = 70) => { if (RM) return; const cols = ["#C6F432", "#EEF0E6", "#C8CB9C", "#3E8E55"];
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 4 + Math.random() * 9;
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6, r: Math.random() * 6, vr: (Math.random() - .5) * .3, life: 1, c: cols[i % 4], bang: i % 3 === 0, sz: 8 + Math.random() * 10 }); }
      if (!running) { running = true; requestAnimationFrame(tickFx); } };
    const toast = (msg: string) => { $("#jy-toastmsg").textContent = msg; const t = $(".toast"); t.classList.add("show"); later(() => t.classList.remove("show"), 2600); };

    // Hero letters jump; the "!" bursts.
    $$(".big path").forEach(p => {
      const jump = () => { p.classList.add("jump"); later(() => p.classList.remove("jump"), 380); };
      on(p, "pointerenter", jump);
      on(p, "click", e => { jump(); if (p.classList.contains("bang")) { const m = e as MouseEvent; burst(m.clientX, m.clientY, 90); } });
    });
    $$(".stack .note").forEach((n, i) => later(() => n.classList.remove("off"), RM ? 0 : 900 + i * 700));
    later(() => { const b = $(".big .bang"); if (b) { const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 3, 50); } }, RM ? 0 : 1300);

    // Nav background, scroll reveals and counters.
    const nav = $("nav.top"); on(window, "scroll", () => nav.classList.toggle("solid", scrollY > 40), { passive: true });
    const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; e.target.classList.add("in"); io.unobserve(e.target);
      $$("[data-count]", e.target).forEach(el => { const end = +el.dataset.count!, suf = el.dataset.suffix || "", t0 = performance.now();
        const step = (now: number) => { const k = RM ? 1 : Math.min(1, (now - t0) / 1400); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1 && alive) requestAnimationFrame(step); };
        requestAnimationFrame(step); }); }), { threshold: .15 });
    $$(".reveal").forEach(el => io.observe(el)); off.push(() => io.disconnect());

    // Demo: AI steps, job cards, typed resume, fact wires.
    let run = 0;
    const convo = $(".convo"), right = $(".right"), wire = $<SVGPathElement>(".wire path");
    const add = (html: string) => { convo.insertAdjacentHTML("beforeend", html); return convo.lastElementChild as HTMLElement; };
    const clearWire = () => { wire.setAttribute("d", ""); $$(".fact.hot,.cite.hot").forEach(e => e.classList.remove("hot")); };
    const link = (cite: HTMLElement) => { clearWire(); const f = $(`.fact[data-f="${cite.dataset.f}"]`); if (!f) return;
      f.classList.add("hot"); cite.classList.add("hot");
      const box = right.getBoundingClientRect(), a = cite.getBoundingClientRect(), b = f.getBoundingClientRect();
      const x1 = a.left - box.left + a.width / 2, y1 = a.top - box.top, x2 = b.right - box.left - 18, y2 = b.bottom - box.top;
      wire.setAttribute("d", `M${x1} ${y1} C${x1} ${y1 - 60} ${x2} ${y2 + 60} ${x2} ${y2}`); };
    const build = async (i: number, j: number, btn: HTMLElement) => {
      const my = ++run, s = SCEN[i]; $$(".jobcard").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      $(".role").textContent = `${s.jobs[j][0]} · tailored for ${s.jobs[j][1].split(" · ")[0]}`;
      const ul = $(".bullets"); ul.innerHTML = ""; clearWire();
      for (const [text, fid] of s.lines) {
        const li = document.createElement("li"); ul.append(li);
        for (let c = 0; c <= text.length; c += 2) { if (my !== run || !alive) return; li.innerHTML = text.slice(0, c) + '<span class="caret"></span>'; await sleep(14); }
        li.innerHTML = `${text}<span class="cite" tabindex="0" data-f="${fid}">${fid}</span>`;
        const cite = $(".cite", li); ["pointerenter", "focus"].forEach(ev => cite.addEventListener(ev, () => link(cite))); ["pointerleave", "blur"].forEach(ev => cite.addEventListener(ev, clearWire));
        await sleep(120);
      }
      const first = $(".cite", ul); if (first) { link(first); later(clearWire, 2200); }
      const r = btn.getBoundingClientRect(); burst(r.right - 30, r.top + 10, 30);
    };
    const play = async (i: number) => {
      const my = ++run, s = SCEN[i];
      $$(".chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.q === String(i))));
      convo.innerHTML = ""; $(".bullets").innerHTML = ""; $(".role").textContent = "Pick a job to build a resume"; clearWire();
      add(`<div class="bubble me">${s.q}</div>`); await sleep(500);
      for (const t of ["search open jobs", "read your facts", "check jobs are still open"]) {
        if (my !== run || !alive) return; const el = add(`<div class="tool"><i></i>joyou · ${t}</div>`); await sleep(650); el.classList.add("done"); }
      if (my !== run || !alive) return;
      add(`<div class="bubble ai">Found ${s.jobs.length} open roles that fit your work. Click one and I'll build the resume.</div>`); await sleep(300);
      for (const [j, k] of s.jobs.entries()) { if (my !== run || !alive) return;
        const b = add(`<button class="jobcard" aria-pressed="false"><b>${k[0]}</b><span class="ok">● open</span><small>${k[1]} · ${k[2]}</small></button>`);
        b.onclick = () => build(i, j, b); await sleep(220); }
    };
    $$(".chip").forEach(c => on(c, "click", () => play(+c.dataset.q!)));
    const demoObs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { demoObs.disconnect(); play(0); } }, { threshold: .35 });
    demoObs.observe($(".demo")); off.push(() => demoObs.disconnect());
    off.push(() => { run++; });

    // Permission switches write to the activity log.
    $$(".sw").forEach(s => on(s, "click", () => {
      const v = s.getAttribute("aria-checked") !== "true"; s.setAttribute("aria-checked", String(v));
      const d = new Date(), t = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      const log = $(".log"); log.insertAdjacentHTML("afterbegin", `<div><b>${t}</b> ${MSG[s.dataset.p!][v ? 0 : 1]}</div>`);
      while (log.children.length > 5) log.lastElementChild!.remove();
    }));

    // Tracker: drag (or tap) cards between columns; Offer celebrates.
    const cols = $$(".col"), order = ["applied", "interview", "offer"];
    const count = () => cols.forEach(c => { $("h3 span", c).textContent = String($$(".tcard", c).length); });
    const landed = (card: HTMLElement, col: HTMLElement) => { count(); if (col.dataset.col === "offer") { const r = card.getBoundingClientRect(); burst(r.left + r.width / 2, r.top, 110); toast(`You got the offer for ${card.firstChild!.textContent}!`); } };
    $$(".tcard").forEach(card => {
      let drag: { dx: number; dy: number; w: number; x0: number; y0: number } | null = null, moved = false;
      on(card, "pointerdown", e => { const p = e as PointerEvent, r = card.getBoundingClientRect(); moved = false;
        drag = { dx: p.clientX - r.left, dy: p.clientY - r.top, w: r.width, x0: p.clientX, y0: p.clientY }; card.setPointerCapture(p.pointerId); });
      on(card, "pointermove", e => { const p = e as PointerEvent; if (!drag) return;
        if (!moved && Math.hypot(p.clientX - drag.x0, p.clientY - drag.y0) < 6) return;
        if (!moved) { moved = true; card.style.width = drag.w + "px"; card.classList.add("drag"); }
        card.style.left = p.clientX - drag.dx + "px"; card.style.top = p.clientY - drag.dy + "px";
        cols.forEach(c => { const r = c.getBoundingClientRect(); c.classList.toggle("over", p.clientX > r.left && p.clientX < r.right && p.clientY > r.top && p.clientY < r.bottom); }); });
      const end = () => { if (!drag) return; drag = null;
        if (moved) { const target = cols.find(c => c.classList.contains("over")); card.classList.remove("drag"); card.style.cssText = "";
          cols.forEach(c => c.classList.remove("over")); if (target && target !== card.parentElement) { target.append(card); landed(card, target); } } };
      on(card, "pointerup", end); on(card, "pointercancel", end);
      on(card, "click", () => { if (moved) return; const i = order.indexOf(card.parentElement!.dataset.col!); if (i < 2) { cols[i + 1].append(card); landed(card, cols[i + 1]); card.focus(); } });
    });

    // Final block: click to celebrate.
    const fin = $(".final");
    on(fin, "click", e => { if ((e.target as HTMLElement).closest("a")) return; const m = e as MouseEvent; burst(m.clientX, m.clientY, 120); });
    on(fin, "keydown", e => { const k = (e as KeyboardEvent).key; if (k === "Enter" || k === " ") { e.preventDefault(); const r = fin.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 120); } });

    return () => { alive = false; off.forEach(f => f()); };
  }, []);

  return (
    <div className="landing" ref={root}>
      <nav className="top" aria-label="Main">
        <div className="wrap">
          <Link href="/" aria-label="Joyou home"><Logo size={22} /></Link>
          <ul><li><a href="#demo">Try it</a></li><li><a href="#control">Privacy</a></li><li><a href="#tracker">Tracker</a></li></ul>
          <div className="act">{signedIn ? <Link className="btn primary" href="/start">Open Joyou →</Link> : <><Link className="btn ghost" href="/sign-in">Sign in</Link><Link className="btn primary" href="/sign-up">Get started</Link></>}</div>
        </div>
      </nav>
      <canvas className="fx" aria-hidden="true" />

      <header className="hero">
        <canvas className="sky" aria-hidden="true" />
        <div className="wrap">
          <div className="big"><Logo size={140} /></div>
          <div className="row">
            <div>
              <h1>Only jobs still open. A resume that&apos;s really you.</h1>
              <p className="lede" style={{ marginTop: 16 }}>Plug your own AI into Joyou. It finds live jobs in India, writes your resume from your real work, and shows who can refer you.</p>
              <div className="ctas"><Link className="btn primary" href="/sign-up">Get started free</Link><a className="btn ghost" href="#demo">Try the demo ↓</a></div>
              <p className="hint"><i />Hover the letters. Click the &quot;!&quot;.</p>
            </div>
            <div className="stack" aria-label="Example notifications">
              {NOTES.map(([t, m]) => (
                <div key={t} className="note off"><div className="app"><Bang /></div><div><div className="t"><b>joyou!</b><span>{t}</span></div><p>{m}</p></div></div>
              ))}
            </div>
          </div>
        </div>
      </header>

      <div className="ticker" aria-hidden="true"><div className="track">{[...TICK, ...TICK, ...TICK, ...TICK].map((t, i) => <span key={i}>{t}</span>)}</div></div>

      <main className="wrap">
        <section>
          <div className="facts reveal">
            <div><b data-count="192">0</b><span>company career boards we read</span></div>
            <div><b data-count="6" data-suffix="h">0</b><span>between checks, closed jobs dropped</span></div>
            <div><b data-count="100" data-suffix="%">0</b><span>of resume lines tied to your facts</span></div>
            <div><b data-count="0">0</b><span>actions your AI takes without your OK</span></div>
          </div>
        </section>

        <section id="demo">
          <div className="shead reveal"><span className="label">Try it · example data</span><h2>Ask. Watch your AI work. <span className="lime">Check every line.</span></h2>
            <p className="lede">Pick a request. Then click a job to build its resume, and hover a line to see the exact fact behind it.</p></div>
          <div className="demo reveal">
            <div className="demo-bar" role="group" aria-label="Pick a request">
              {SCEN.map((s, i) => <button key={i} className="chip" data-q={i} aria-pressed="false">{s.chip}</button>)}
            </div>
            <div className="demo-body">
              <div className="convo" aria-live="polite"><p style={{ color: "var(--muted)", fontSize: 14 }}>Pick a request above to start.</p></div>
              <div className="right">
                <span className="label">Your facts</span>
                <div className="factlist">{Object.entries(FACTS).map(([k, v]) => <div key={k} className="fact" data-f={k}><code>{k}</code><span>{v}</span></div>)}</div>
                <span className="label" style={{ marginTop: 6 }}>Resume</span>
                <div className="paper"><div className="who">Alex Rivera</div><div className="role">Pick a job to build a resume</div><ul className="bullets" /></div>
                <svg className="wire"><path d="" /></svg>
              </div>
            </div>
          </div>
        </section>

        <section id="control">
          <div className="split">
            <div className="reveal">
              <span className="label">You&apos;re in control</span>
              <h2 style={{ marginTop: 14 }}>Your AI can read. It can&apos;t act until <span className="lime">you</span> say so.</h2>
              <ul className="points"><li>Every connected app starts as read only.</li><li>Turn on writing, sending or deleting per app, any time.</li><li>Every action lands in your activity log.</li></ul>
            </div>
            <div className="panel reveal" aria-label="Gmail permissions, try them">
              <span className="label">Gmail · try the switches</span>
              {PERMS.map(([k, name, desc, onByDefault, risky]) => (
                <div key={k} className="prow"><span>{name}<small>{desc}</small></span>
                  <button className={`sw${risky ? " risky" : ""}`} role="switch" aria-checked={onByDefault} data-p={k} aria-label={name} /></div>
              ))}
              <div className="log" aria-live="polite"><div><b>09:41</b> AI read 4 recruiter emails</div></div>
            </div>
          </div>
        </section>

        <section id="tracker">
          <div className="shead reveal"><span className="label">Tracker · drag the cards</span><h2>Move a job to <span className="lime">Offer</span>. Feel it.</h2>
            <p className="lede">Your AI keeps this up to date. Try it: drag a card, or tap it to move it forward.</p></div>
          <div className="board reveal">
            {COLS.map(([k, name, cards]) => (
              <div key={k} className={`col${k === "offer" ? " offer" : ""}`} data-col={k}>
                <h3>{name} <span>{cards.length}</span></h3>
                {cards.map(([t, s]) => <button key={t} className="tcard">{t}<small>{s}</small></button>)}
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="shead reveal"><span className="label">Questions</span><h2>Good to know</h2></div>
          <div className="faq reveal">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>

        <div className="final reveal" role="button" tabIndex={0} aria-label="Celebrate">
          <Logo size={60} />
          <h2>Find the job.<br />Feel the joy.</h2>
          <Link className="btn" href="/sign-up">Get started free</Link>
          <span className="tip">Click anywhere here.</span>
        </div>

        <footer><Logo size={18} /><span>© 2026 Joyou · Made for job seekers in India</span>
          <span className="links"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></span></footer>
      </main>

      <div className="toast note" role="status"><div className="app"><Bang /></div><div><div className="t"><b>joyou!</b><span>now</span></div><p id="jy-toastmsg" /></div></div>
    </div>
  );
}

// dev-screen: a software engineer's screen, drawn in code. Every scene is one window on a dark desk: an IDE where code is
// typed with a real cadence and run, a terminal, an embedding-space plot, a pipeline diagram, a chat app or a list of notes.
// Everything is timed to the narration (scene.words) so what you see happens as it is said.
//
// Layout (1080x1920): chapter + headline y 96-250 · window y 290-1380 · captions centred ~y 1500 · pipeline rail y 1700.
// Storyboard: each scene carries `dev: { kind, step, ... }` (see docs/storyboard.md, "dev-screen").
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import type { SceneProps, StyleDef, VideoProps, Scene } from '../lib/types';
import { F } from '../lib/fonts';
import { Icon, Headline } from '../lib/util';

const FPS = 30;
const C = {
  desk: '#0a0d13', win: '#12161e', bar: '#171c25', side: '#0f131a', line: '#232a36', text: '#d5dce7', muted: '#7b8595', dim: '#4c5565',
  accent: '#5aa9ff', green: '#4ec98a', yellow: '#e5c07b', purple: '#c792ea', orange: '#f29e74', red: '#ef6b73', cyan: '#7fdbca', comment: '#5f6b7c',
  sel: 'rgba(90,169,255,0.16)',
};
const WX = 40, WY = 290, WW = 1000, WH = 1090;
const STEPS = ['Ingest', 'Chunk', 'Embed', 'Store', 'Retrieve', 'Generate'];

type Dev = any;
const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const rand = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// seconds into the scene at which `cue` is spoken (first word starting with it), else a fraction of the scene
const cueT = (sc: Scene, cue: string | undefined, frac: number) => {
  if (cue) {
    const k = cue.toLowerCase().replace(/[^a-z0-9]/g, '');
    const w = (sc.words || []).find((x) => x.w.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(k));
    if (w) return w.s;
  }
  return sc.dur * frac;
};

// ------------------------------------------------------------------ syntax highlighting (Python, shell, plain)
const PY_KW = new Set('def class return import from as for in if elif else with not and or is None True False lambda yield try except finally raise while break continue pass async await global'.split(' '));
const PY_BI = new Set('print len range enumerate open list dict str int float zip sorted set tuple min max sum any all isinstance super'.split(' '));
type Tok = { t: string; c: string; w?: number };
function hlPython(line: string): Tok[] {
  const out: Tok[] = [];
  const re = /(#.*$)|([rfbu]?"(?:[^"\\]|\\.)*"?|[rfbu]?'(?:[^'\\]|\\.)*'?)|(@\w+)|(\b\d+(?:\.\d+)?(?:e-?\d+)?\b)|([A-Za-z_]\w*)|(\s+)|([^\sA-Za-z_\d])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const [s, com, str, dec, num, id] = m;
    if (com) out.push({ t: s, c: C.comment });
    else if (str) out.push({ t: s, c: C.green });
    else if (dec) out.push({ t: s, c: C.yellow });
    else if (num) out.push({ t: s, c: C.orange });
    else if (id) {
      const next = line.slice(re.lastIndex).match(/^\s*\(/);
      const prev = out.length ? out[out.length - 1].t : '';
      out.push({ t: s, c: PY_KW.has(s) ? C.purple : s === 'self' ? C.red : PY_BI.has(s) ? C.cyan : prev === 'def ' || prev === 'class ' ? C.accent
        : next ? C.accent : /^[A-Z][A-Z_0-9]+$/.test(s) ? C.orange : C.text, w: PY_KW.has(s) ? 600 : 400 });
    } else out.push({ t: s, c: C.text });
  }
  // merge "def"+" " so the name after it is coloured as a definition
  return out.reduce<Tok[]>((a, t) => { if (a.length && a[a.length - 1].c === C.purple && /^\s+$/.test(t.t)) { a[a.length - 1] = { ...a[a.length - 1], t: a[a.length - 1].t + t.t }; return a; } a.push(t); return a; }, []);
}
function hlShell(line: string): Tok[] {
  if (line.startsWith('$ ')) {
    const [cmd, ...rest] = line.slice(2).split(' ');
    return [{ t: '$ ', c: C.green, w: 700 }, { t: cmd, c: C.accent, w: 600 }, { t: rest.length ? ' ' + rest.join(' ') : '', c: C.text }];
  }
  return [{ t: line, c: C.text }];
}
const Code: React.FC<{ toks: Tok[] }> = ({ toks }) => <>{toks.map((k, i) => <span key={i} style={{ color: k.c, fontWeight: k.w || 400 }}>{k.t}</span>)}</>;

// ------------------------------------------------------------------ typing schedule: real cadence, auto-indent, pauses
function schedule(text: string, t0: number, t1: number, seed: number) {
  const d: number[] = [];
  let atLineStart = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') { d.push(text[i - 1] === ':' ? 9 : 5); atLineStart = true; continue; }
    if (atLineStart && ch === ' ') { d.push(0); continue; }          // the editor auto-indents
    atLineStart = false;
    d.push((ch === ' ' ? 0.7 : /[(),.=:\[\]]/.test(ch) ? 1.5 : 1) * (0.55 + rand(seed + i) * 0.9));
  }
  const tot = d.reduce((a, b) => a + b, 0) || 1;
  const span = Math.min(t1 - t0, text.length / 11);                 // never slower than ~11 chars/s: idle afterwards
  const at: number[] = []; let acc = 0;
  for (const x of d) { acc += x; at.push(t0 + (acc / tot) * span); }
  return { at, end: t0 + span };
}

// ------------------------------------------------------------------ window chrome
const Window: React.FC<{ title: string; children: React.ReactNode; h?: number; y?: number; x?: number; w?: number; appear: number; icon?: string; z?: number; badge?: React.ReactNode }> = ({ title, children, h = WH, y = WY, x = WX, w = WW, appear, icon, z, badge }) => (
  <div style={{ position: 'absolute', left: x, top: y + (1 - appear) * 40, width: w, height: h, opacity: appear, borderRadius: 18, overflow: 'hidden', zIndex: z,
    background: C.win, border: `1px solid ${C.line}`, boxShadow: '0 40px 90px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.02) inset' }}>
    <div style={{ height: 52, background: C.bar, borderBottom: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 10 }}>
      {['#ff5f57', '#febc2e', '#28c840'].map((c) => <div key={c} style={{ width: 15, height: 15, borderRadius: 8, background: c, opacity: 0.9 }} />)}
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, marginRight: 75, fontFamily: F.ui, fontSize: 21, color: C.muted, fontWeight: 500 }}>
        {badge}{icon && !badge ? <Icon name={icon} size={20} color={C.muted} /> : null}{title}</div>
    </div>
    <div style={{ position: 'absolute', top: 52, left: 0, right: 0, bottom: 0 }}>{children}</div>
  </div>
);

const Cursor: React.FC<{ x: number; y: number; click: number }> = ({ x, y, click }) => (
  <div style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none' }}>
    {click > 0 && click < 1 ? <div style={{ position: 'absolute', left: -22, top: -22, width: 44, height: 44, borderRadius: 22, border: `3px solid ${C.accent}`, opacity: 1 - click, transform: `scale(${0.5 + click})` }} /> : null}
    <svg width={30} height={40} viewBox="0 0 30 40" style={{ filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.6))', transform: `scale(${click > 0 && click < 0.35 ? 0.88 : 1})` }}>
      <path d="M2 2 L2 32 L10 25 L15 37 L20 35 L15 23 L26 23 Z" fill="#fff" stroke="#111" strokeWidth={2} strokeLinejoin="round" />
    </svg>
  </div>
);

// ------------------------------------------------------------------ IDE: typing editor + integrated terminal
const LH = 37, CW = 14.45, FS = 24;   // line height, char width (JetBrains Mono at 24 px), font size
const termRow = (l: string, key: string | number) =>
  l.startsWith('!ok ') ? <div key={key} style={{ whiteSpace: 'pre', color: C.green }}>{l.slice(4)}</div>
  : l.startsWith('!dim ') ? <div key={key} style={{ whiteSpace: 'pre', color: C.muted }}>{l.slice(5)}</div>
  : l.startsWith('!hi ') ? <div key={key} style={{ whiteSpace: 'pre', color: C.yellow }}>{l.slice(4)}</div>
  : l.startsWith('$ ') ? <div key={key} style={{ whiteSpace: 'pre' }}><Code toks={hlShell(l)} /></div>
  : <div key={key} style={{ whiteSpace: 'pre', color: C.text }}>{l}</div>;
const Terminal: React.FC<{ lines: string[]; start: number; t: number; height: number; cmdTyped?: boolean; seed: number; title?: string; history?: string[]; fs?: number; lh?: number }> = ({ lines, start, t, height, seed, history = [], fs = 21.5, lh = 33 }) => {
  // history: earlier commands and output already on screen (static); line 0 of lines is the command, typed at start;
  // output lines appear one by one (a "!pause" line adds a beat; "!bar label" animates a progress bar)
  const rows: React.ReactNode[] = history.map((l, i) => termRow(l, 'h' + i));
  let tt = start;
  const cmd = lines[0] || '';
  const typedN = Math.max(0, Math.min(cmd.length, Math.floor((t - start) * 26)));
  tt = start + cmd.length / 26 + 0.25;
  const pr = cmd.startsWith('$ ') ? 2 : 0;
  rows.push(<div key="c" style={{ whiteSpace: 'pre' }}><Code toks={hlShell(cmd.slice(0, t >= start ? Math.max(pr, typedN) : pr))} />{t >= start && typedN < cmd.length ? <span style={{ background: C.text, color: C.text }}>_</span> : null}</div>);
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('!pause')) { tt += parseFloat(l.split(' ')[1] || '0.6'); continue; }
    const at = tt; tt += l.startsWith('!bar') ? 1.4 : 0.09 + rand(seed + i) * 0.12;
    if (t < at) break;
    if (l.startsWith('!bar')) {
      const p = interpolate(t, [at, at + 1.3], [0, 1], clamp);
      const label = l.slice(5);
      const n = 26, k = Math.round(p * n);
      rows.push(<div key={i} style={{ whiteSpace: 'pre', color: C.text }}>{label} <span style={{ color: C.accent }}>{'━'.repeat(k)}</span><span style={{ color: C.dim }}>{'━'.repeat(n - k)}</span> {Math.round(p * 100)}%</div>);
    } else rows.push(termRow(l, i));
  }
  const visible = Math.floor((height - 24) / lh);
  const scroll = Math.max(0, rows.length - visible) * lh;
  return <div style={{ position: 'absolute', inset: 0, padding: '12px 24px', fontFamily: F.code, fontSize: fs, lineHeight: `${lh}px`, overflow: 'hidden' }}>
    <div style={{ transform: `translateY(${-scroll}px)` }}>{rows}</div></div>;
};

const IDE: React.FC<{ sc: Scene; dev: Dev; t: number; appear: number }> = ({ sc, dev, t, appear }) => {
  const code: string = dev.code || '';
  const lines = code.split('\n');
  const from = Math.max(0, Math.min(lines.length, dev.type_from ?? 0));
  const pre = lines.slice(0, from).join('\n') + (from > 0 && from < lines.length ? '\n' : '');
  const typed = lines.slice(from).join('\n');
  const run: string[] | undefined = dev.run;
  const typeEnd = run ? sc.dur * (dev.type_until ?? 0.55) : sc.dur * 0.88;
  const sch = schedule(typed, 0.35, typeEnd, sc.id.length * 31);
  const n = sch.at.filter((x) => x <= t).length;
  const shown = pre + typed.slice(0, n);
  const shownLines = shown.split('\n');
  const caretLine = shownLines.length - 1, caretCol = shownLines[caretLine].length;
  // run: cursor travels to the Run button, clicks, the integrated terminal opens and streams the output
  const runAt = run ? Math.max(sch.end + 0.5, cueT(sc, dev.run_cue, (dev.run_at ?? 0.6))) : 1e9;
  const history: string[] = dev.history || [];
  const panel = !!run || history.length > 0;                                 // the integrated terminal stays open, as in a real editor
  const termOpen = panel ? 1 : 0;
  const bodyH = WH - 52 - 50 - 38 - 34;                                      // tabs, breadcrumbs, status bar
  const termH = panel ? (dev.term_h ?? 400) : 0;
  const edH = bodyH - termH * termOpen;
  const visibleLines = Math.floor((edH - 16) / LH);
  const scrollTo = Math.max(0, caretLine - visibleLines + 3);
  const scroll = scrollTo * LH;
  const focus: number[] = dev.focus || [];
  const focusOn = interpolate(t, [cueT(sc, dev.focus_cue, 0.7), cueT(sc, dev.focus_cue, 0.7) + 0.4], [0, 1], clamp);
  const gutter = 64;
  const caretX = 56 + gutter + 18 + caretCol * CW, caretY = 52 + 50 + 38 + 8 + (caretLine * LH) - scroll;
  const runX = WW - 64, runY = 52 + 12;
  const mv = interpolate(t, [runAt - 0.9, runAt - 0.05], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const cx = interpolate(mv, [0, 1], [Math.min(caretX + 40, WW - 120), runX + 6]) + Math.sin(mv * Math.PI) * -30;
  const cy = interpolate(mv, [0, 1], [caretY + 30, runY + 10]) - Math.sin(mv * Math.PI) * 60;
  const click = interpolate(t, [runAt, runAt + 0.5], [0, 1], clamp);
  const blink = Math.floor(t * 2.2) % 2 === 0 || n < typed.length;
  const tabs: string[] = dev.tabs || [dev.file];
  return (<>
    <Window title={`${dev.project || 'rag-demo'} — ${dev.file}`} appear={appear} icon="code">
      {/* activity bar */}
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 34, width: 56, background: C.side, borderRight: `1px solid ${C.line}`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26, paddingTop: 22 }}>
        {['files', 'search', 'git-branch', 'bug', 'package'].map((ic, i) => <Icon key={ic} name={ic} size={26} color={i === 0 ? C.text : C.dim} stroke={1.6} />)}
      </div>
      {/* tabs */}
      <div style={{ position: 'absolute', left: 56, right: 0, top: 0, height: 50, background: C.bar, borderBottom: `1px solid ${C.line}`, display: 'flex', alignItems: 'stretch', fontFamily: F.ui, fontSize: 20 }}>
        {tabs.map((f) => { const on = f === dev.file; return (
          <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 22px', background: on ? C.win : 'transparent', color: on ? C.text : C.muted, borderRight: `1px solid ${C.line}`, borderTop: on ? `2px solid ${C.accent}` : '2px solid transparent' }}>
            <span style={{ color: f.endsWith('.py') ? C.yellow : C.cyan, fontFamily: F.code, fontSize: 17, fontWeight: 700 }}>{f.endsWith('.py') ? 'py' : f.split('.').pop()}</span>{f}
            {on && n < typed.length ? <div style={{ width: 9, height: 9, borderRadius: 5, background: C.text, opacity: 0.7 }} /> : null}</div>); })}
        <div style={{ flex: 1 }} />
        {run ? <div style={{ display: 'flex', alignItems: 'center', padding: '0 18px', color: click > 0 ? C.green : C.muted }}><Icon name="play" size={24} color={click > 0 ? C.green : C.muted} /></div> : null}
      </div>
      {/* breadcrumbs */}
      <div style={{ position: 'absolute', left: 56, right: 0, top: 50, height: 38, display: 'flex', alignItems: 'center', gap: 8, padding: '0 24px', fontFamily: F.ui, fontSize: 18, color: C.muted, borderBottom: `1px solid ${C.line}` }}>
        {(dev.project || 'rag-demo')}<span style={{ color: C.dim }}>›</span>{(dev.path || dev.file)}{dev.symbol ? <><span style={{ color: C.dim }}>›</span><span style={{ color: C.accent }}>{dev.symbol}</span></> : null}
      </div>
      {/* code */}
      <div style={{ position: 'absolute', left: 56, right: 0, top: 88, height: edH, overflow: 'hidden', fontFamily: F.code, fontSize: FS, lineHeight: `${LH}px` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 8 - scroll }}>
          {shownLines.map((l, i) => {
            const isFocus = focus.includes(i + 1);
            return <div key={i} style={{ display: 'flex', height: LH, background: isFocus ? `rgba(90,169,255,${0.13 * focusOn})` : i === caretLine && n < typed.length + 1 ? 'rgba(255,255,255,0.035)' : 'transparent',
              boxShadow: isFocus && focusOn > 0 ? `inset 4px 0 0 rgba(90,169,255,${focusOn})` : undefined }}>
              <div style={{ width: gutter, textAlign: 'right', color: i === caretLine ? C.muted : C.dim, paddingRight: 4, flexShrink: 0 }}>{i + 1}</div>
              <div style={{ paddingLeft: 18, whiteSpace: 'pre', opacity: focus.length && focusOn > 0 && !isFocus ? 1 - 0.45 * focusOn : 1 }}><Code toks={hlPython(l)} />
                {i === caretLine && blink && click === 0 ? <span style={{ display: 'inline-block', width: 3, height: 30, background: C.accent, verticalAlign: -6, marginLeft: 1 }} /> : null}</div>
            </div>;
          })}
        </div>
      </div>
      {/* integrated terminal */}
      {panel ? <div style={{ position: 'absolute', left: 56, right: 0, bottom: 34, height: termH * termOpen, background: '#0c0f15', borderTop: `1px solid ${C.line}`, overflow: 'hidden' }}>
        <div style={{ height: 40, display: 'flex', alignItems: 'center', gap: 28, padding: '0 24px', fontFamily: F.ui, fontSize: 17, color: C.muted, letterSpacing: 1 }}>
          <span style={{ color: C.text, borderBottom: `2px solid ${C.accent}`, paddingBottom: 6 }}>TERMINAL</span><span>OUTPUT</span><span>PROBLEMS</span></div>
        <div style={{ position: 'absolute', top: 40, left: 0, right: 0, bottom: 0 }}><Terminal lines={run || ['$ ']} start={run ? runAt + 0.7 : 1e9} t={t} height={termH - 40} seed={sc.id.length} history={history} /></div>
      </div> : null}
      {/* status bar */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 34, background: '#1a2230', display: 'flex', alignItems: 'center', gap: 26, padding: '0 18px', fontFamily: F.ui, fontSize: 16.5, color: '#aab6c8' }}>
        <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="git-branch" size={16} color="#aab6c8" />main</span>
        <span>{run && click > 0 && t < runAt + 3 ? 'Running…' : '✓ 0 problems'}</span><div style={{ flex: 1 }} />
        <span>Ln {caretLine + 1}, Col {caretCol + 1}</span><span>UTF-8</span><span>Python 3.12 (.venv)</span>
      </div>
      {run && mv > 0 && t < runAt + 1.2 ? <Cursor x={cx} y={cy} click={click} /> : null}
    </Window>
    {dev.pip ? <Pip sc={sc} pip={dev.pip} t={t} runAt={runAt} /> : null}
  </>);
};

// ------------------------------------------------------------------ standalone terminal
const TLH = 38;
const TermWin: React.FC<{ sc: Scene; dev: Dev; t: number; appear: number }> = ({ sc, dev, t, appear }) => {
  // several commands, each typed then streamed; dev.cmds: [{lines: [...], cue?, at?}]
  const blocks: any[] = dev.cmds || [];
  let lastEnd = 0.4, total = 0;
  const rendered: React.ReactNode[] = [];
  const fd = dev.finder;                                  // the docs folder in Finder, tiled above the terminal
  const fH = fd ? (fd.h ?? 430) : 0, tY = fd ? WY + fH + 18 : WY, tH = WH - (fd ? fH + 18 : 0);
  const fSel = fd ? (fd.select || []).filter((c: any) => t >= cueT(sc, c.cue, c.at ?? 0.1)).reduce((m: number, c: any) => Math.max(m, c.n), 0) : 0;
  blocks.forEach((b, i) => {
    const st = Math.max(lastEnd + 0.3, cueT(sc, b.cue, b.at ?? (i / Math.max(1, blocks.length)) * 0.85));
    const outN = b.lines.length - 1;
    lastEnd = st + b.lines[0].length / 26 + 0.25 + outN * 0.16 + b.lines.filter((l: string) => l.startsWith('!bar')).length * 1.3;
    const vis = b.lines.filter((l: string) => !l.startsWith('!pause')).length;
    const bh = Math.min(vis, 1 + Math.max(0, Math.floor((t - st - b.lines[0].length / 26 - 0.25) / 0.12) + 1)) * TLH + 10;
    if (t >= st - 0.05) total += bh;
    if (t >= st - 0.05) rendered.push(<div key={i} style={{ position: 'relative', height: bh, flexShrink: 0 }}>
      <Terminal lines={b.lines} start={st} t={t} height={2000} seed={i + 7} fs={24} lh={TLH} /></div>);
  });
  return (
    <>
    {fd ? <FinderWindow files={fd.files} titles={fd.titles} y={WY} h={fH} appear={appear} sel={fSel} total={fd.total} /> : null}
    <Window title={`${dev.user || 'dev'}@macbook — ${dev.cwd || '~/code/rag-demo'} — zsh`} appear={appear} icon="terminal" y={tY} h={tH}>
      <div style={{ position: 'absolute', inset: 0, background: '#0c0f15', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', top: 6 - Math.max(0, total - (tH - 52 - 24)) }}>{rendered}</div>
      </div>
    </Window>
    </>
  );
};

// ------------------------------------------------------------------ embedding space
const Vectors: React.FC<{ sc: Scene; dev: Dev; t: number; appear: number }> = ({ sc, dev, t, appear }) => {
  const groups: any[] = dev.groups || [];
  const W2 = WW, H2 = WH - 52, cx0 = 60, cy0 = 40, PW = W2 - 120, PH = 700;
  const pts: { x: number; y: number; c: string; label?: string; g: number; i: number }[] = [];
  groups.forEach((g, gi) => (g.items as string[]).forEach((label, i) => {
    const a = rand(gi * 50 + i) * Math.PI * 2, r = 40 + rand(gi * 77 + i * 3) * 90;
    pts.push({ x: cx0 + g.x * PW + Math.cos(a) * r, y: cy0 + g.y * PH + Math.sin(a) * r * 0.8, c: g.color, label, g: gi, i });
  }));
  const tPts = cueT(sc, dev.points_cue, 0.08);
  // the rest of the corpus: faint points around each topic plus a sparse spread (a real projection is never 11 dots)
  const bg: { x: number; y: number; c: string; d: number }[] = [];
  groups.forEach((g, gi) => { for (let j = 0; j < 34; j++) { const a = rand(900 + gi * 97 + j) * Math.PI * 2, r = Math.sqrt(rand(400 + gi * 31 + j * 7)) * 200;
    bg.push({ x: cx0 + g.x * PW + Math.cos(a) * r, y: cy0 + g.y * PH + Math.sin(a) * r * 0.75, c: g.color, d: rand(gi * 13 + j) }); } });
  for (let j = 0; j < 46; j++) bg.push({ x: cx0 + 20 + rand(1300 + j) * (PW - 40), y: cy0 + 20 + rand(1700 + j) * (PH - 40), c: C.dim, d: rand(j + 5) });
  const q = dev.query;
  const tQ = q ? cueT(sc, q.cue, 0.45) : 1e9;
  const tK = q ? cueT(sc, q.near_cue, 0.62) : 1e9;
  const qx = q ? cx0 + q.x * PW : 0, qy = q ? cy0 + q.y * PH : 0;
  const near = q ? pts.map((p, k) => ({ p, k, d: Math.hypot(p.x - qx, p.y - qy) })).sort((a, b) => a.d - b.d).slice(0, q.k || 3) : [];
  const pair = dev.pair as [number, number] | undefined;     // indices into pts: two items that mean the same thing
  const tPair = cueT(sc, dev.pair_cue, 0.5);
  return (
    <Window title={dev.title || 'embeddings.ipynb — 2-D projection of 384-dim vectors'} appear={appear} icon="scatter-chart">
      <div style={{ position: 'absolute', inset: 0, background: '#0e121a' }}>
        <svg width={W2} height={PH + 80} style={{ position: 'absolute', left: 0, top: 0 }}>
          {Array.from({ length: 11 }).map((_, i) => <line key={'h' + i} x1={cx0} x2={cx0 + PW} y1={cy0 + i * PH / 10} y2={cy0 + i * PH / 10} stroke={C.line} strokeWidth={1} opacity={0.6} />)}
          {Array.from({ length: 11 }).map((_, i) => <line key={'v' + i} y1={cy0} y2={cy0 + PH} x1={cx0 + i * PW / 10} x2={cx0 + i * PW / 10} stroke={C.line} strokeWidth={1} opacity={0.6} />)}
          {q && t > tK ? near.map((n, i) => { const p = interpolate(t, [tK + i * 0.25, tK + i * 0.25 + 0.5], [0, 1], clamp); return (
            <line key={'n' + i} x1={qx} y1={qy} x2={qx + (n.p.x - qx) * p} y2={qy + (n.p.y - qy) * p} stroke={C.yellow} strokeWidth={3} strokeDasharray="8 6" opacity={0.9} />); }) : null}
          {pair && t > tPair ? (() => { const a = pts[pair[0]], b = pts[pair[1]]; const p = interpolate(t, [tPair, tPair + 0.6], [0, 1], clamp);
            return a && b ? <line x1={a.x} y1={a.y} x2={a.x + (b.x - a.x) * p} y2={a.y + (b.y - a.y) * p} stroke="#fff" strokeWidth={3} opacity={0.8} /> : null; })() : null}
          {bg.map((p, k) => { const s = interpolate(t, [tPts - 0.3 + p.d * 0.9, tPts + p.d * 0.9], [0, 1], clamp);
            return p.x > cx0 && p.x < cx0 + PW && p.y > cy0 && p.y < cy0 + PH ? <circle key={'b' + k} cx={p.x} cy={p.y} r={4.5} fill={p.c} opacity={0.42 * s * (q && t > tK ? 0.6 : 1)} /> : null; })}
          {pts.map((p, k) => { const s = interpolate(t, [tPts + k * 0.06, tPts + k * 0.06 + 0.35], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
            const hot = (q && t > tK && near.some((n) => n.k === k)) || (pair && t > tPair && pair.includes(k));
            return <circle key={k} cx={p.x} cy={p.y} r={(hot ? 13 : 9) * s} fill={p.c} opacity={q && t > tK && !hot ? 0.35 : 0.95} stroke={hot ? '#fff' : 'none'} strokeWidth={3} />; })}
          {q && t > tQ ? (() => { const s = interpolate(t, [tQ, tQ + 0.5], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2.5)) }); const pulse = (t - tQ) % 1.4 / 1.4;
            return <g><circle cx={qx} cy={qy} r={16 + pulse * 40} fill="none" stroke={C.yellow} strokeWidth={2.5} opacity={(1 - pulse) * 0.8} />
              <rect x={qx - 15 * s} y={qy - 15 * s} width={30 * s} height={30 * s} transform={`rotate(45 ${qx} ${qy})`} fill={C.yellow} /></g>; })() : null}
        </svg>
        {/* labels for the highlighted / named points */}
        {(() => { const placed: { x: number; y: number; w: number; h: number }[] = [];
          const qW = q ? Math.min(400, ('Q: ' + q.text).length * 11.5 + 24) : 0, qH = q && ('Q: ' + q.text).length * 11.5 + 24 > 400 ? 72 : 38;
          if (q && t > tQ) placed.push({ x: Math.min(qx + 26, W2 - 420), y: qy - 54, w: qW, h: qH });
          return pts.map((p, k) => { const hot = (q && t > tK && near.some((n) => n.k === k)) || (pair && t > tPair && pair.includes(k));
          const show = hot || (dev.label_all && t > tPts + k * 0.06 + 0.3);
          if (!show || !p.label) return null;
          const w = p.label.length * 10.5 + 22, x = Math.min(p.x + 18, W2 - 40 - w);
          let y = p.y - 16;                                   // step down until the label is clear of every label already placed
          const hit = () => placed.some((o) => x < o.x + o.w && o.x < x + w && y < o.y + o.h + 4 && o.y < y + 38);
          for (let guard = 0; guard < 10 && hit(); guard++) y += 40;
          placed.push({ x, y, w, h: 34 });
          return <div key={'l' + k} style={{ position: 'absolute', left: x, top: y, fontFamily: F.ui, fontSize: 20, color: '#e9eef6', background: 'rgba(14,18,26,0.85)', padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap', border: `1px solid ${hot ? C.yellow : C.line}` }}>{p.label}</div>; }); })()}
        {q && t > tQ ? <div style={{ position: 'absolute', left: Math.min(qx + 26, W2 - 420), top: qy - 54, fontFamily: F.ui, fontSize: 21, fontWeight: 600, color: '#111', background: C.yellow, padding: '4px 12px', borderRadius: 8, maxWidth: 400 }}>Q: {q.text}</div> : null}
        {/* legend + results table */}
        <div style={{ position: 'absolute', left: cx0, top: PH + 70, display: 'flex', gap: 26, fontFamily: F.ui, fontSize: 19, color: C.muted }}>
          {groups.map((g, i) => <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 13, height: 13, borderRadius: 7, background: g.color }} />{g.name}</span>)}</div>
        {q && q.results ? <div style={{ position: 'absolute', left: cx0, right: 60, top: PH + 115, fontFamily: F.code, fontSize: 21, color: C.text }}>
          {(q.results as [string, string][]).map(([score, text], i) => { const p = interpolate(t, [tK + 0.3 + i * 0.3, tK + 0.6 + i * 0.3], [0, 1], clamp);
            return <div key={i} style={{ display: 'flex', gap: 18, opacity: p, transform: `translateX(${(1 - p) * 20}px)`, lineHeight: '38px' }}>
              <span style={{ color: C.yellow, width: 70, flexShrink: 0 }}>{score}</span><span style={{ flexShrink: 0 }}><FileBadge file={text.split(' ')[0]} /></span><span style={{ color: i === 0 ? '#fff' : C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{text}</span></div>; })}
        </div> : null}
      </div>
    </Window>
  );
};

// ------------------------------------------------------------------ pipeline diagram
const Diagram: React.FC<{ sc: Scene; dev: Dev; t: number; appear: number }> = ({ sc, dev, t, appear }) => {
  const nodes: any[] = dev.nodes || [];
  const groups: any[] = dev.groups || [];
  const n = nodes.length, top = 40, gap = 18, avail = WH - 52 - 80;
  const nh = Math.min(132, (avail - gap * (n - 1)) / n);
  const at = nodes.map((nd, i) => cueT(sc, nd.cue, 0.06 + (i / Math.max(1, n)) * 0.75));
  return (
    <Window title={dev.title || 'architecture.excalidraw'} appear={appear} icon="workflow">
      <div style={{ position: 'absolute', inset: 0, background: '#0e121a', backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1.2px, transparent 1.2px)', backgroundSize: '28px 28px' }}>
        {groups.map((g, i) => { const y0 = top + g.from * (nh + gap) - 10, y1 = top + g.to * (nh + gap) + nh + 10; const p = 0.3 + 0.7 * interpolate(t, [at[g.from] - 0.1, at[g.from] + 0.5], [0, 1], clamp);
          return <div key={i} style={{ position: 'absolute', left: 36, width: 70, top: y0, height: y1 - y0, opacity: p, borderLeft: `3px solid ${g.color}`, borderTop: `3px solid ${g.color}`, borderBottom: `3px solid ${g.color}`, borderRadius: '14px 0 0 14px' }}>
            <div style={{ position: 'absolute', left: -2, top: '50%', transform: 'translate(-50%,-50%) rotate(-90deg)', fontFamily: F.ui, fontWeight: 800, fontSize: 21, letterSpacing: 4, color: g.color, background: '#0e121a', padding: '0 12px', whiteSpace: 'nowrap' }}>{g.label}</div>
          </div>; })}
        {nodes.map((nd, i) => {
          const p = interpolate(t, [at[i], at[i] + 0.45], [0, 1], { ...clamp, easing: ease });
          const y = top + i * (nh + gap);
          const active = t >= at[i] && (i === n - 1 || t < at[i + 1]);
          return <React.Fragment key={i}>
            {i > 0 ? <div style={{ position: 'absolute', left: 540 - WX, top: y - gap, height: gap, width: 3, background: C.line }}>
              {t > at[i] ? <div style={{ position: 'absolute', left: -4, width: 11, height: 11, borderRadius: 6, background: C.accent, top: ((t * 1.6 + i * 0.3) % 1) * gap - 5, boxShadow: `0 0 12px ${C.accent}` }} /> : null}</div> : null}
            <div style={{ position: 'absolute', left: 140, right: 60, top: y + (1 - p) * 10, height: nh, opacity: 0.3 + 0.7 * p, borderRadius: 18, background: active ? '#17202d' : '#141922',
              border: `2px solid ${active ? (nd.color || C.accent) : C.line}`, display: 'flex', alignItems: 'center', gap: 26, padding: '0 30px', boxShadow: active ? `0 0 34px ${(nd.color || C.accent)}33` : 'none' }}>
              <div style={{ width: 70, height: 70, borderRadius: 16, background: `${nd.color || C.accent}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon name={nd.icon} size={40} color={nd.color || C.accent} stroke={1.8} /></div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 34, color: '#f1f4f9' }}>{nd.label}</div>
                {nd.sub ? <div style={{ fontFamily: nd.mono ? F.code : F.ui, fontSize: 22, color: C.muted, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nd.sub}</div> : null}
              </div>
              {nd.docs ? <><div style={{ flex: 1 }} /><DocStack n={nd.docs} h={nh - 26} /></> : null}
            </div>
          </React.Fragment>;
        })}
      </div>
    </Window>
  );
};

// ------------------------------------------------------------------ chat app (the RAG app as a user sees it)
const Chat: React.FC<{ sc: Scene; dev: Dev; t: number; appear: number }> = ({ sc, dev, t, appear }) => {
  const qText: string = dev.question || '';
  const tq = 0.3, qN = Math.floor(interpolate(t, [tq, tq + qText.length / 22], [0, qText.length], clamp));
  const sent = tq + qText.length / 22 + 0.35;
  const sources: any[] = dev.sources || [];
  const tSrc = Math.max(sent + 0.6, cueT(sc, dev.sources_cue, 0.3));
  const tAns = Math.max(sent + 0.8, sources.length ? tSrc + 0.4 + sources.length * 0.35 : 0, cueT(sc, dev.answer_cue, 0.35));
  const ans: string = dev.answer || '';
  const aN = Math.floor(interpolate(t, [tAns, Math.min(sc.dur * 0.94, tAns + ans.length / 34)], [0, ans.length], clamp));
  const shownAns = ans.slice(0, aN);
  const parts = shownAns.split(/(\[\d+\])/g);
  // the app's server log in a terminal tiled under the browser: each request, retrieval and model call as it happens
  const tEnd = Math.min(sc.dur * 0.94, tAns + ans.length / 34);
  const q = qText.length > 34 ? qText.slice(0, 33) + '…' : qText;
  const top = sources[0];
  const log: [number, string][] = dev.log || (dev.bad ? [
    [sent, `INFO   POST /chat  q="${q}"`],
    [sent + 0.4, '!dim INFO   retrieval: off (no index loaded)'],
    [tAns - 0.3, `INFO   ${dev.model || 'llama3.1'}  prompt=31 tok  context=0 docs`],
    [tEnd + 0.2, '!hi WARN   answer returned with 0 sources'],
  ] : [
    [sent, `INFO   POST /chat  q="${q}"`],
    [tSrc, `INFO   embed query  384-d  6 ms`],
    [tSrc + 0.5, `INFO   retrieve k=${dev.k || 4}  41 ms  top=${top ? top.score + ' ' + top.file : '-'}`],
    [tAns - 0.2, `INFO   ${dev.model || 'llama3.1'}  prompt=812 tok  context=${dev.k || 4} chunks`],
    [tEnd + 0.2, `!ok INFO   200 OK  1.9 s  cites ${sources.map((_, i) => `[${i + 1}]`).join(' ')}`],
  ]);
  const logH = dev.log_h ?? (dev.bad ? 470 : 380), chatH = WH - logH - 18;
  const logRows = ['$ streamlit run app.py', '!dim   Local URL: http://localhost:8501', '!dim   Network URL: http://192.168.1.24:8501', '', ...log.filter(([at]) => t >= at).map(([, l]) => l)];
  const dd = dev.doc;                                     // the source document, opened under the chat (replaces the log from its cue)
  const docAt = dd ? (dd.cue || dd.at !== undefined ? cueT(sc, dd.cue, dd.at ?? 0) : -1) : 1e9;
  const docA = dd ? (docAt < 0 ? 1 : interpolate(t, [docAt, docAt + 0.45], [0, 1], { ...clamp, easing: ease })) : 0;
  const dk = (c: string | undefined, f: number) => cueT(sc, c, f);
  const docMarks: any = {};
  if (dd) Object.entries(dd.marks || {}).forEach(([id, m]: any) => { docMarks[id] = { ...m, p: interpolate(t, [dk(m.cue, 0.5), dk(m.cue, 0.5) + 0.35], [0, 1], clamp) }; });
  const docHl = dd ? interpolate(t, [dk(dd.highlight_cue, 0.4), dk(dd.highlight_cue, 0.4) + 0.6], [0, 1], clamp) : 0;
  return (<>
    {dd && docA > 0 ? <PdfWindow doc={dd.doc} y={WY + chatH + 18} h={logH} appear={appear * docA} z={3} focus={dd.focus}
      focusP={interpolate(t, [Math.max(0, docAt) + 0.3, Math.max(0, docAt) + 1.6], [0, 1], { ...clamp, easing: ease })}
      opts={{ hl: docHl > 0 ? dd.highlight : undefined, hlP: docHl, marks: docMarks }} /> : null}
    {docA < 1 ? <Window title={dev.server || 'dev@macbook — ~/code/rag-demo — streamlit'} appear={appear * (1 - docA)} icon="terminal" y={WY + chatH + 18} h={logH}>
      <div style={{ position: 'absolute', inset: 0, background: '#0c0f15', padding: '14px 24px', fontFamily: F.code, fontSize: 21, lineHeight: '34px', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 24, right: 24, bottom: 14 }}>{logRows.map((l, i) => l ? termRow(l, i) : <div key={i} style={{ height: 34 }} />)}</div>
      </div>
    </Window> : null}
    <Window title={dev.app || 'Support Assistant — localhost:8501'} appear={appear} icon="message-square" h={chatH}>
      <div style={{ position: 'absolute', inset: 0, background: '#0f131b', padding: '34px 40px', fontFamily: F.ui }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ maxWidth: 760, background: '#25344a', color: '#eef3fa', fontSize: 31, lineHeight: 1.35, padding: '20px 26px', borderRadius: '22px 22px 6px 22px' }}>
            {qText.slice(0, qN)}{qN < qText.length ? <span style={{ opacity: Math.floor(t * 3) % 2 ? 1 : 0 }}>|</span> : null}</div></div>
        {sources.length && t > tSrc ? <div style={{ marginTop: 34 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: C.muted, fontSize: 22, marginBottom: 14 }}>
            <Icon name="search" size={22} color={C.muted} />{t < tAns ? `Searching ${dev.corpus || '1,204 chunks'}…` : `Retrieved ${sources.length} passages`}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {sources.map((s, i) => { const p = interpolate(t, [tSrc + 0.3 + i * 0.35, tSrc + 0.6 + i * 0.35], [0, 1], clamp);
              return <div key={i} style={{ opacity: p, transform: `translateY(${(1 - p) * 10}px)`, display: 'flex', gap: 14, alignItems: 'center', background: '#151c27', border: `1px solid ${C.line}`, borderRadius: 12, padding: '10px 16px', fontSize: 21, color: C.text }}>
                <span style={{ fontFamily: F.code, color: '#111', background: C.accent, borderRadius: 6, padding: '0 8px', fontWeight: 700 }}>{i + 1}</span>
                <FileBadge file={s.file} size={15} /><span style={{ fontFamily: F.code, color: C.cyan }}>{s.file}</span><span style={{ color: C.dim }}>·</span>
                <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.muted }}>{s.text}</span>
                <span style={{ fontFamily: F.code, color: C.yellow }}>{s.score}</span></div>; })}
          </div></div> : null}
        {t > tAns ? <div style={{ marginTop: 34, display: 'flex', gap: 20 }}>
          <div style={{ width: 54, height: 54, borderRadius: 14, background: dev.bad ? '#3a1d22' : '#183028', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Icon name={dev.bad ? 'bot' : 'sparkles'} size={30} color={dev.bad ? C.red : C.green} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 31, lineHeight: 1.42, color: '#e6ebf2' }}>
              {parts.map((p, i) => /^\[\d+\]$/.test(p) ? <span key={i} style={{ fontFamily: F.code, fontSize: 21, color: '#111', background: C.accent, borderRadius: 6, padding: '1px 7px', margin: '0 3px', verticalAlign: 4 }}>{p.slice(1, -1)}</span> : <span key={i}>{p}</span>)}
              {aN < ans.length ? <span style={{ display: 'inline-block', width: 12, height: 26, background: C.text, marginLeft: 4, opacity: 0.8 }} /> : null}</div>
            {dev.bad && aN >= ans.length ? <div style={{ marginTop: 20, display: 'inline-flex', gap: 10, alignItems: 'center', color: C.red, fontSize: 22, border: `1px solid ${C.red}`, borderRadius: 10, padding: '6px 14px' }}>
              <Icon name="triangle-alert" size={22} color={C.red} />{dev.bad_note || 'No sources. The model guessed.'}</div> : null}
            {!dev.bad && dev.note && aN >= ans.length ? <div style={{ marginTop: 20, display: 'inline-flex', gap: 10, alignItems: 'center', color: C.green, fontSize: 22, border: `1px solid ${C.green}`, borderRadius: 10, padding: '6px 14px' }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: C.green, boxShadow: `0 0 10px ${C.green}` }} />{dev.note}</div> : null}
          </div></div> : null}
      </div>
    </Window>
  </>);
};

// ------------------------------------------------------------------ notes (pitfalls, checklists)
const Notes: React.FC<{ sc: Scene; dev: Dev; t: number; appear: number }> = ({ sc, dev, t, appear }) => {
  const items: any[] = dev.items || [];
  const nh = Math.min(200, (WH - 52 - 70 - 20 * (items.length - 1)) / items.length);
  return (
    <Window title={dev.title || 'NOTES.md'} appear={appear} icon="notebook-pen">
      <div style={{ position: 'absolute', inset: 0, background: '#0f131b', padding: '35px 40px' }}>
        {items.map((it, i) => { const t0 = cueT(sc, it.cue, 0.08 + i * 0.2); const p = interpolate(t, [t0, t0 + 0.45], [0, 1], { ...clamp, easing: ease });
          const active = t >= t0 && (i === items.length - 1 || t < cueT(sc, items[i + 1].cue, 0.08 + (i + 1) * 0.2));
          return <div key={i} style={{ height: nh, marginBottom: 20, opacity: 0.3 + 0.7 * p, transform: `translateX(${(1 - p) * 12}px)`, display: 'flex', gap: 26, alignItems: 'center', padding: '0 30px', borderRadius: 18,
            background: active ? '#17202d' : '#131922', border: `2px solid ${active ? (it.color || C.yellow) : C.line}` }}>
            <div style={{ fontFamily: F.code, fontSize: 30, color: it.color || C.yellow, fontWeight: 700, width: 44 }}>{String(i + 1).padStart(2, '0')}</div>
            <div><div style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 34, color: '#f1f4f9' }}>{it.title}</div>
              {it.body ? <div style={{ fontFamily: it.mono ? F.code : F.ui, fontSize: 23, color: C.muted, marginTop: 6 }}>{it.body}</div> : null}</div>
            {it.docs ? <><div style={{ flex: 1 }} /><DocStack n={it.docs} h={Math.min(150, nh - 40)} tag={it.doc_tag} /></> : null}
          </div>; })}
      </div>
    </Window>
  );
};

// ------------------------------------------------------------------ documents: the real files the pipeline reads
// A document is data (storyboard `doc`: {file, org, title, meta, blocks: [{id, h} | {id, p}], footer, pages}); it is laid
// out on a white page in fixed page units (760 wide) so highlights, chunk brackets and scrolling know where each block is.
type DocSpec = { file: string; org?: string; title: string; meta?: string; blocks: { id?: string; h?: string; p?: string }[]; footer?: string; pages?: number };
const PAGE_W = 760, PAGE_PAD = 70, BODY_TOP = 250;
const layoutDoc = (d: DocSpec) => {
  let y = BODY_TOP;
  const items = d.blocks.map((b) => {
    const top = y + (b.h ? 16 : 0);
    const h = b.h ? 38 : Math.ceil((b.p || '').length / 54) * 35 + 4;    // 54 chars a line at 19.5 px Inter in 620 px: a safe upper bound
    y = top + h + (b.h ? 6 : 16);
    return { b, y: top, h };
  });
  return { items, height: Math.max(y + 90, 1000) };
};
const blockY = (d: DocSpec, id?: string) => { const L = layoutDoc(d); const it = L.items.find((x) => x.b.id === id); return it ? it.y + it.h / 2 : 0; };

type PageOpts = { hl?: Record<string, string>; hlP?: number; scan?: number; chunks?: { from: string; to: string; color: string; p: number }[]; marks?: Record<string, { text: string; color: string; p: number }> };
const DocPage: React.FC<{ doc: DocSpec; opts?: PageOpts }> = ({ doc, opts = {} }) => {
  const L = layoutDoc(doc);
  const idx = (id: string) => L.items.findIndex((x) => x.b.id === id);
  const paras = L.items.filter((x) => x.b.p);
  return (
    <div style={{ position: 'relative', width: PAGE_W, height: L.height, background: '#fbfaf7', color: '#23262b', fontFamily: F.ui }}>
      {/* letterhead */}
      <div style={{ position: 'absolute', left: PAGE_PAD, top: 52, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 34, height: 34, borderRadius: 8, background: '#1f4e79', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 14, height: 14, borderRadius: 3, border: '3px solid #f2c14e', transform: 'rotate(45deg)' }} /></div>
        <div style={{ fontWeight: 800, fontSize: 19, letterSpacing: 2.5, color: '#1f4e79' }}>{(doc.org || '').toUpperCase()}</div>
        <div style={{ flex: 1 }} />
      </div>
      <div style={{ position: 'absolute', right: PAGE_PAD, top: 60, fontSize: 14, color: '#7a7f88', letterSpacing: 1 }}>CUSTOMER POLICIES</div>
      <div style={{ position: 'absolute', left: PAGE_PAD, right: PAGE_PAD, top: 104, height: 3, background: '#1f4e79' }} />
      <div style={{ position: 'absolute', left: PAGE_PAD, top: 134, fontWeight: 750, fontSize: 36, letterSpacing: -0.5 }}>{doc.title}</div>
      {doc.meta ? <div style={{ position: 'absolute', left: PAGE_PAD, top: 188, fontSize: 15.5, color: '#6b717b' }}>{doc.meta}</div> : null}
      {/* text selection sweep (what pypdf extracts) */}
      {opts.scan !== undefined ? paras.map((it, k) => { const p = Math.max(0, Math.min(1, opts.scan! * paras.length - k)); return p > 0 ?
        <div key={'s' + k} style={{ position: 'absolute', left: PAGE_PAD - 6, top: it.y - 3, height: it.h + 2, width: (PAGE_W - 2 * PAGE_PAD + 12) * p, background: 'rgba(90,150,255,0.24)', borderRadius: 3 }} /> : null; }) : null}
      {/* highlighter */}
      {Object.entries(opts.hl || {}).map(([id, col]) => { const it = L.items[idx(id)]; if (!it) return null; return (
        <div key={'h' + id} style={{ position: 'absolute', left: PAGE_PAD - 8, top: it.y - 4, height: it.h + 4, width: (PAGE_W - 2 * PAGE_PAD + 16) * (opts.hlP ?? 1), background: col, borderRadius: 4 }} />); })}
      {/* chunk brackets: one coloured bar per chunk in the left margin; overlapping chunks sit side by side */}
      {(opts.chunks || []).map((c, k) => { const a = L.items[idx(c.from)], b = L.items[idx(c.to)]; if (!a || !b) return null;
        const y0 = a.y - 6, y1 = b.y + b.h + 4; return <React.Fragment key={'c' + k}>
          <div style={{ position: 'absolute', left: 22 + (k % 2) * 16, top: y0, height: (y1 - y0) * c.p, width: 9, borderRadius: 5, background: c.color }} />
          <div style={{ position: 'absolute', left: PAGE_PAD - 8, right: PAGE_PAD - 8, top: y0, height: y1 - y0, background: c.color, opacity: 0.1 * c.p, borderRadius: 4 }} />
        </React.Fragment>; })}
      {L.items.map((it, i) => it.b.h
        ? <div key={i} style={{ position: 'absolute', left: PAGE_PAD, right: PAGE_PAD, top: it.y, fontWeight: 700, fontSize: 23, color: '#1f2933' }}>{it.b.h}</div>
        : <div key={i} style={{ position: 'absolute', left: PAGE_PAD, right: PAGE_PAD, top: it.y, fontSize: 19.5, lineHeight: '35px', color: '#30343b' }}>{it.b.p}</div>)}
      {/* margin notes */}
      {Object.entries(opts.marks || {}).map(([id, m]) => { const it = L.items[idx(id)]; if (!it || m.p <= 0) return null; return (
        <div key={'m' + id} style={{ position: 'absolute', ...(m.text.length <= 4 ? { right: 16, top: it.y + 2 } : { left: PAGE_PAD, top: it.y + it.h + 2 }), opacity: m.p, transform: `scale(${0.9 + 0.1 * m.p})`, transformOrigin: 'left center',
          fontSize: 16, fontWeight: 700, color: '#fff', background: m.color, padding: '3px 10px', borderRadius: 6 }}>{m.text}</div>); })}
      {doc.footer ? <div style={{ position: 'absolute', left: PAGE_PAD, right: PAGE_PAD, top: L.height - 60, display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#8a8f98', borderTop: '1px solid #e3e1dc', paddingTop: 12 }}>
        <span>{doc.footer}</span><span>Page 1 of {doc.pages || 3}</span></div> : null}
    </div>
  );
};

// a page thumbnail (Finder icons, Preview sidebar, diagram nodes): title + grey text lines on paper
const MiniPage: React.FC<{ w: number; title?: string; md?: boolean; seed?: number; on?: boolean }> = ({ w, title, md, seed = 1, on }) => {
  const h = w * 1.3;
  return <div style={{ width: w, height: h, background: '#fbfaf7', borderRadius: Math.max(2, w * 0.03), boxShadow: on ? `0 0 0 3px ${C.accent}` : '0 3px 10px rgba(0,0,0,0.45)', position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
    {!md ? <div style={{ position: 'absolute', left: w * 0.1, right: w * 0.1, top: w * 0.09, height: Math.max(1, w * 0.018), background: '#1f4e79' }} /> : null}
    {title && w >= 90 ? <div style={{ position: 'absolute', left: w * 0.1, right: w * 0.06, top: w * 0.14, fontFamily: md ? F.code : F.ui, fontWeight: 700, fontSize: w * 0.075, color: '#23262b', lineHeight: 1.15 }}>{md ? '# ' : ''}{title}</div>
      : <div style={{ position: 'absolute', left: w * 0.1, width: w * 0.55, top: w * 0.16, height: Math.max(2, w * 0.05), background: '#3a3f47', borderRadius: 1 }} />}
    {Array.from({ length: 11 }).map((_, i) => <div key={i} style={{ position: 'absolute', left: w * 0.1, top: w * (0.42 + i * 0.075), height: Math.max(1, w * 0.022), borderRadius: 1, background: i % 4 === 0 ? '#9aa0a8' : '#c9ccd1',
      width: w * (i % 4 === 0 ? 0.42 : 0.62 + rand(seed * 17 + i) * 0.18) }} />)}
  </div>;
};

const DocStack: React.FC<{ n: number; h: number; tag?: string }> = ({ n, h, tag }) => {
  const w = h / 1.3;
  return <div style={{ position: 'relative', width: w + (n - 1) * w * 0.32, height: h, flexShrink: 0 }}>
    {Array.from({ length: n }).map((_, i) => <div key={i} style={{ position: 'absolute', left: i * w * 0.32, top: 0, transform: `rotate(${(i - (n - 1) / 2) * 5}deg)` }}><MiniPage w={w} seed={i + 9} /></div>)}
    {tag ? <div style={{ position: 'absolute', right: -6, bottom: -8, fontFamily: F.code, fontSize: 16, fontWeight: 700, color: '#111', background: C.yellow, borderRadius: 6, padding: '1px 7px' }}>{tag}</div> : null}
  </div>;
};
const FileBadge: React.FC<{ file: string; size?: number }> = ({ file, size = 17 }) => {
  const pdf = file.endsWith('.pdf');
  return <span style={{ fontFamily: F.ui, fontWeight: 800, fontSize: size * 0.72, color: '#fff', background: pdf ? '#d24b4b' : '#4a7fc1', borderRadius: 4, padding: `1px ${size * 0.3}px`, letterSpacing: 0.5, verticalAlign: 2 }}>{pdf ? 'PDF' : 'MD'}</span>;
};

// Preview-style PDF viewer: toolbar, page thumbnails, the page scrolled to the block being talked about
const PdfWindow: React.FC<{ doc: DocSpec; x?: number; y: number; w?: number; h: number; appear: number; focus?: string; focusP?: number; opts?: PageOpts; zoom?: number; thumbs?: boolean; z?: number }> = ({ doc, x = WX, y, w = WW, h, appear, focus, focusP = 1, opts, zoom, thumbs = true, z }) => {
  const side = thumbs && w >= 800 ? 132 : 0;
  const mainW = w - side, vh = h - 52;
  const s = zoom ?? (mainW - 56) / PAGE_W;
  const L = layoutDoc(doc);
  const target = focus ? Math.max(0, Math.min(L.height * s - vh, blockY(doc, focus) * s - vh * 0.42)) : 0;
  const scroll = target * focusP;
  return (
    <Window title={`${doc.file} — Page 1 of ${doc.pages || 3}`} appear={appear} badge={<FileBadge file={doc.file} size={18} />} x={x} y={y} w={w} h={h} z={z}>
      <div style={{ position: 'absolute', inset: 0, background: '#2b2d31' }}>
        {side ? <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: side, background: '#232428', borderRight: '1px solid #18191c', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, paddingTop: 18 }}>
          {[0, 1, 2].map((i) => <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <MiniPage w={72} seed={i + 3} on={i === 0} /><div style={{ fontFamily: F.ui, fontSize: 14, color: i === 0 ? C.text : C.muted }}>{i + 1}</div></div>)}
        </div> : null}
        <div style={{ position: 'absolute', left: side, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: (mainW - PAGE_W * s) / 2, top: 20 - scroll, width: PAGE_W * s, height: L.height * s, boxShadow: '0 6px 30px rgba(0,0,0,0.5)' }}>
            <div style={{ transform: `scale(${s})`, transformOrigin: '0 0' }}><DocPage doc={doc} opts={opts} /></div>
          </div>
        </div>
      </div>
    </Window>
  );
};

// Finder (icon view) of the docs folder: page previews as icons, files selected as they are named
const FinderWindow: React.FC<{ files: string[]; titles?: Record<string, string>; y: number; h: number; appear: number; sel?: number; total?: number }> = ({ files, titles = {}, y, h, appear, sel = 0, total }) => (
  <Window title="docs" appear={appear} icon="folder" y={y} h={h}>
    <div style={{ position: 'absolute', inset: 0, background: '#1e1f23', fontFamily: F.ui }}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 200, background: '#26272c', borderRight: '1px solid #17181b', padding: '18px 18px', fontSize: 18, color: '#c9ccd2', display: 'flex', flexDirection: 'column', gap: 13 }}>
        <div style={{ fontSize: 14, color: C.muted, fontWeight: 700 }}>Favorites</div>
        {['Recents', 'Desktop', 'Documents', 'Downloads', 'code'].map((n) => <div key={n} style={{ display: 'flex', gap: 10, alignItems: 'center', color: n === 'code' ? '#fff' : undefined }}>
          <Icon name={n === 'Recents' ? 'clock' : n === 'Downloads' ? 'download' : 'folder'} size={18} color={n === 'code' ? C.accent : '#8fb3e8'} />{n}</div>)}
        <div style={{ fontSize: 14, color: C.muted, fontWeight: 700, marginTop: 8 }}>Locations</div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Icon name="hard-drive" size={18} color="#8fb3e8" />Macintosh HD</div>
      </div>
      <div style={{ position: 'absolute', left: 200, right: 0, top: 0, bottom: 40, display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: '12px 30px', padding: '18px 34px' }}>
        {files.map((f, i) => { const on = i < sel; return <div key={f} style={{ width: 210, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <div style={{ height: 106, display: 'flex', alignItems: 'flex-end' }}><MiniPage w={80} title={titles[f]} md={f.endsWith('.md')} seed={i + 1} on={on} /></div>
          <div style={{ fontSize: 16.5, color: on ? '#fff' : '#d8dbe0', background: on ? '#2f6fd6' : 'transparent', borderRadius: 6, padding: '2px 8px', whiteSpace: 'nowrap' }}>{f}</div></div>; })}
      </div>
      <div style={{ position: 'absolute', left: 200, right: 0, bottom: 0, height: 40, borderTop: '1px solid #17181b', display: 'flex', alignItems: 'center', gap: 8, padding: '0 20px', fontSize: 15.5, color: C.muted }}>
        <Icon name="hard-drive" size={15} color={C.muted} />Macintosh HD › Users › dev › code › rag-demo › docs<div style={{ flex: 1 }} />{sel ? `${sel} of ` : ''}{total || files.length} items</div>
    </div>
  </Window>
);

// small floating windows that sit over the IDE: a notebook cell, a database table, a Quick Look text file
const NotebookBody: React.FC<{ cells: { in: string; out: string; t: number }[]; t: number }> = ({ cells, t }) => (
  <div style={{ position: 'absolute', inset: 0, background: '#14181f', padding: '16px 22px', fontFamily: F.code, fontSize: 20, lineHeight: '30px', display: 'flex', flexDirection: 'column', gap: 14 }}>
    {cells.map((c, i) => t < c.t ? null : <div key={i}>
      <div style={{ display: 'flex', gap: 12 }}><span style={{ color: C.green, flexShrink: 0 }}>In [{i + 3}]:</span><span style={{ whiteSpace: 'pre-wrap' }}><Code toks={hlPython(c.in)} /></span></div>
      {t > c.t + 0.5 ? <div style={{ display: 'flex', gap: 12, marginTop: 4 }}><span style={{ color: C.red, flexShrink: 0 }}>Out[{i + 3}]:</span><span style={{ color: C.text, whiteSpace: 'pre-wrap' }}>{c.out}</span></div> : null}
    </div>)}
  </div>
);
const TableBody: React.FC<{ cols: string[]; widths: number[]; rows: string[][]; t: number; t0: number }> = ({ cols, widths, rows, t, t0 }) => (
  <div style={{ position: 'absolute', inset: 0, background: '#14181f', fontFamily: F.code, fontSize: 18.5 }}>
    <div style={{ display: 'flex', background: '#1b212b', borderBottom: `1px solid ${C.line}`, color: C.muted, fontFamily: F.ui, fontWeight: 700, fontSize: 16 }}>
      {cols.map((c, i) => <div key={c} style={{ width: widths[i], padding: '10px 12px', flexShrink: 0 }}>{c}</div>)}</div>
    {rows.map((r, k) => { const p = interpolate(t, [t0 + k * 0.35, t0 + k * 0.35 + 0.3], [0, 1], clamp); return <div key={k} style={{ display: 'flex', opacity: p, borderBottom: `1px solid ${C.line}`, color: C.text }}>
      {r.map((v, i) => <div key={i} style={{ width: widths[i], padding: '10px 12px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 0, color: i === 0 ? C.cyan : i === r.length - 1 ? C.yellow : C.text }}>{v}</div>)}</div>; })}
  </div>
);
const TextBody: React.FC<{ lines: string[]; t: number; t0: number }> = ({ lines, t, t0 }) => {
  const n = Math.floor(interpolate(t, [t0, t0 + 1.2], [0, lines.length], clamp));
  return <div style={{ position: 'absolute', inset: 0, background: '#14181f', padding: '14px 22px', fontFamily: F.code, fontSize: 19, lineHeight: '29px', color: C.text, whiteSpace: 'pre' }}>
    {lines.slice(0, n).map((l, i) => <div key={i} style={{ color: /^\[\d\]/.test(l) ? C.text : /^(Context|Question|Answer)/.test(l) ? C.yellow : C.muted }}>{l || ' '}</div>)}</div>;
};

// a floating window over the IDE. pip: {view: pdf|notebook|table|text, place: low|high, cue/at (show), until_cue/until (hide), ...}
const Pip: React.FC<{ sc: Scene; pip: any; t: number; runAt: number }> = ({ sc, pip, t, runAt }) => {
  const t0 = cueT(sc, pip.cue, pip.at ?? 0.08);
  const t1 = pip.until_cue ? cueT(sc, pip.until_cue, 1) : pip.until !== undefined ? sc.dur * pip.until : (pip.place !== 'high' && runAt < 1e8 ? runAt - 0.5 : 1e9);
  const a = Math.min(interpolate(t, [t0, t0 + 0.4], [0, 1], { ...clamp, easing: ease }), interpolate(t, [t1, t1 + 0.35], [1, 0], clamp));
  if (a <= 0) return null;
  const high = pip.place === 'high';
  const x = WX + 330, w = WW - 350, y = high ? WY + 150 : WY + WH - 34 - 400 + 22, h = pip.h ?? (high ? 430 : 368);
  const k = (x2: string | undefined, f: number) => cueT(sc, x2, f);
  if (pip.view === 'pdf') {
    const hlP = interpolate(t, [k(pip.highlight_cue, 0.3), k(pip.highlight_cue, 0.3) + 0.5], [0, 1], clamp);
    const scan = pip.scan ? interpolate(t, [k(pip.scan_cue, 0.1), k(pip.scan_end_cue, 0.45)], [0, 1], clamp) : undefined;
    const chunks = (pip.chunks || []).map((c: any, i: number) => ({ ...c, p: interpolate(t, [k(c.cue, 0.15 + i * 0.12), k(c.cue, 0.15 + i * 0.12) + 0.45], [0, 1], clamp) }));
    const marks: any = {};
    Object.entries(pip.marks || {}).forEach(([id, m]: any) => { marks[id] = { ...m, p: interpolate(t, [k(m.cue, 0.4), k(m.cue, 0.4) + 0.35], [0, 1], clamp) }; });
    return <PdfWindow doc={pip.doc} x={x} y={y} w={w} h={h} appear={a} focus={pip.focus} focusP={interpolate(t, [t0 + 0.2, t0 + 1.2], [0, 1], { ...clamp, easing: ease })} thumbs={false} z={5}
      zoom={pip.zoom ?? 0.95} opts={{ hl: hlP > 0 ? pip.highlight : undefined, hlP, scan, chunks, marks }} />;
  }
  const body = pip.view === 'notebook' ? <NotebookBody t={t} cells={(pip.cells || []).map((c: any, i: number) => ({ ...c, t: Math.max(t0 + 0.3, k(c.cue, 0.2 + i * 0.2)) }))} />
    : pip.view === 'table' ? <TableBody cols={pip.cols} widths={pip.widths} rows={pip.rows} t={t} t0={t0 + 0.4} />
    : <TextBody lines={pip.lines || []} t={t} t0={t0 + 0.3} />;
  return <Window title={pip.title || ''} appear={a} icon={pip.view === 'notebook' ? 'notebook' : pip.view === 'table' ? 'database' : 'scroll-text'} x={x} y={y} w={w} h={h} z={5}>{body}</Window>;
};

// ------------------------------------------------------------------ scene
const Scene_: React.FC<SceneProps> = ({ scene, index, total }) => {
  const f = useCurrentFrame();
  const lead = index > 0 ? 0.32 : 0;          // Main's cross-dissolve starts the sequence 0.32 s before the scene
  const t = f / FPS - lead;
  const dev: Dev = (scene as any).dev || { kind: 'notes', items: [] };
  const appear = interpolate(f, [0, 12], [0, 1], { ...clamp, easing: ease });
  const props = { sc: scene, dev, t, appear };
  const chap = dev.chapter || '';
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 92, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        {chap ? <div style={{ fontFamily: F.code, fontSize: 22, letterSpacing: 3, color: C.accent, opacity: appear }}>{chap}</div> : null}
        <Headline text={scene.headline} style={{ fontFamily: F.ui, fontWeight: 750, fontSize: 60, color: '#f3f6fb', lineHeight: 1.08, letterSpacing: -1, opacity: appear }} keyStyle={{ color: C.accent }} />
      </div>
      {dev.kind === 'ide' ? <IDE {...props} /> : dev.kind === 'terminal' ? <TermWin {...props} /> : dev.kind === 'vectors' ? <Vectors {...props} />
        : dev.kind === 'diagram' ? <Diagram {...props} /> : dev.kind === 'chat' ? <Chat {...props} /> : <Notes {...props} />}
    </AbsoluteFill>
  );
};

// desk: deep blue-black with a soft key light behind the window, faint grid, film grain-free (encodes cleanly)
const Background: React.FC<{ props: VideoProps }> = () => (
  <AbsoluteFill style={{ background: `radial-gradient(1100px 900px at 50% 38%, #172235 0%, ${C.desk} 62%)` }}>
    <AbsoluteFill style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
  </AbsoluteFill>
);

// pipeline rail under the captions: where we are in Ingest → Generate (scene.dev.step, 0-5; -1 hides it)
const Overlay: React.FC<{ props: VideoProps }> = ({ props }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const sc = props.scenes.find((s) => t >= s.start - 0.15 && t < s.start + s.dur) || props.scenes[props.scenes.length - 1];
  const step: number = (sc as any)?.dev?.step ?? -1;
  const all = (sc as any)?.dev?.rail_all;
  const done = (i: number) => all || i < step;
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 1712, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: F.ui, fontSize: 22, fontWeight: 600 }}>
      {STEPS.map((s, i) => <React.Fragment key={s}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 14px', borderRadius: 30, border: `2px solid ${i === step || all ? C.accent : C.line}`,
          background: i === step ? C.accent : done(i) ? 'rgba(90,169,255,0.14)' : 'rgba(255,255,255,0.03)', color: i === step ? '#08111f' : done(i) ? '#cfe4ff' : C.dim }}>{s}</div>
        {i < STEPS.length - 1 ? <div style={{ flex: 1, height: 2, margin: '0 4px', background: done(i + 1) || i + 1 === step ? C.accent : C.line, opacity: 0.8 }} /> : null}
      </React.Fragment>)}
    </div>
  );
};

export const devScreen: StyleDef = {
  Scene: Scene_, Background, Overlay,
  captions: { variant: 'bold', y: 1505, key: C.accent, font: `'Inter Var', Inter, sans-serif`, bg: 'rgba(8,11,17,0.82)' },
};

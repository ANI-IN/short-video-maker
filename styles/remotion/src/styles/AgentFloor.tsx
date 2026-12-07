// agent-floor: a multi-agent system run live on a light operations console. A dark run bar on top counts agents,
// tokens and dollars for the whole video; agent panes split open as workers spawn, each with its own context-window
// gauge and a streaming tool-call log; briefs and compressed summaries fly between lead and workers; pattern diagrams
// (handoffs, critic loops, group chat) animate messages along their edges; a light code editor types real SDK code.
// A scrolling run timeline under the captions draws every agent's activity as a live trace.
//
// Layout (1080x1920): run bar y 34-118 · chapter + headline y 150-330 · stage y 350-1420 · captions ~y 1460-1560 ·
// run timeline y 1622-1842 · logo bottom-right.
// Storyboard: scene.af = { blocks: [...], cam, meter, act } (docs/storyboard.md, "agent-floor"). Every cue is a spoken word.
import React from 'react';
import { AbsoluteFill, Easing, useCurrentFrame } from 'remotion';
import type { SceneProps, StyleDef, VideoProps, Scene } from '../lib/types';
import { F } from '../lib/fonts';
import { Icon, Headline } from '../lib/util';
import { cueT } from './ProtocolMap';

const FPS = 30;
const P = {
  bg: '#edf1f7', bg2: '#e2e8f1', card: '#ffffff', line: '#d9e0ea', ink: '#0f172a', ink2: '#334155', muted: '#64748b', faint: '#94a3b8',
  dark: '#0f172a', dark2: '#1e293b', red: '#dc2626', green: '#16a34a',
};
const AC: Record<string, [string, string]> = {
  lead: ['#4f46e5', '#e0e7ff'], teal: ['#0d9488', '#ccfbf1'], amber: ['#d97706', '#fef3c7'], rose: ['#e11d48', '#ffe4e6'], sky: ['#0284c7', '#e0f2fe'],
  violet: ['#7c3aed', '#ede9fe'], lime: ['#4d7c0f', '#ecfccb'], slate: ['#475569', '#e2e8f0'], red: ['#dc2626', '#fee2e2'], green: ['#16a34a', '#dcfce7'],
};
const ac = (k?: string) => AC[k || 'slate'] || AC.slate;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ramp = (t: number, a: number, d = 0.5) => cl((t - a) / d);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const back = (x: number) => { const c = 1.3; x = cl(x); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const at = (sc: Scene, it: any, frac = 0) => cueT(sc, it?.cue, it?.frac ?? frac);
const until = (sc: Scene, it: any, dflt = 1e9) => (it?.until !== undefined ? cueT(sc, it.until, 1) : dflt);
const hex = (a: number) => Math.round(cl(a) * 255).toString(16).padStart(2, '0');
const fmtTok = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : `${Math.round(v)}`);

// ------------------------------------------------------------------ global: run bar meters + run timeline, built once
type G = { meter: { t: number; d: number; tokens: number; cost: number; agents: number }[]; act: { t0: number; t1: number; lane: number; label: string; c: string }[]; run: string };
let GC: { key: any; g: G } | null = null;
function global(props: VideoProps): G {
  if (GC && GC.key === props) return GC.g;
  const g: G = { meter: [{ t: 0, d: 0.1, tokens: 0, cost: 0, agents: 0 }], act: [], run: 'agent-run' };
  props.scenes.forEach((sc: any) => {
    const af = sc.af; if (!af) return;
    if (af.run) g.run = af.run;
    (af.meter || []).forEach((m: any) => { const prev = g.meter[g.meter.length - 1]; g.meter.push({ ...prev, ...m, t: sc.start + at(sc, m), d: m.d ?? 1.4 }); });
    (af.act || []).forEach((a: any) => g.act.push({ t0: sc.start + at(sc, a), t1: a.until !== undefined ? sc.start + cueT(sc, a.until, 1) : sc.start + sc.dur, lane: a.lane ?? 0, label: a.label || '', c: a.c || 'lead' }));
  });
  g.meter.sort((a, b) => a.t - b.t);
  GC = { key: props, g };
  return g;
}
const meterAt = (g: G, T: number) => {
  let cur = g.meter[0], prev = g.meter[0];
  for (const m of g.meter) if (m.t <= T) { prev = cur; cur = m; }
  const p = ease(ramp(T, cur.t, cur.d));
  return { tokens: lerp(prev.tokens, cur.tokens, p), cost: lerp(prev.cost, cur.cost, p), agents: Math.round(lerp(prev.agents, cur.agents, p)) };
};

const RunBar: React.FC<{ props: VideoProps }> = ({ props }) => {
  const T = useCurrentFrame() / FPS; const g = global(props); const m = meterAt(g, T);
  const blink = 0.55 + 0.45 * Math.abs(Math.sin(T * 2.6));
  const Meter = ({ k, v }: { k: string; v: string }) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
      <div style={{ fontFamily: F.code, fontSize: 15, letterSpacing: 2, color: '#94a3b8', fontWeight: 700 }}>{k}</div>
      <div style={{ fontFamily: F.code, fontSize: 30, color: '#f8fafc', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{v}</div>
    </div>);
  return (
    <div style={{ position: 'absolute', left: 36, right: 36, top: 34, height: 86, borderRadius: 22, background: P.dark, boxShadow: '0 14px 34px rgba(15,23,42,0.25)',
      display: 'flex', alignItems: 'center', padding: '0 30px', gap: 26 }}>
      <div style={{ width: 16, height: 16, borderRadius: 8, background: '#ef4444', opacity: blink, boxShadow: '0 0 14px #ef4444' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: F.code, fontSize: 15, letterSpacing: 2, color: '#94a3b8', fontWeight: 700 }}>LIVE RUN</div>
        <div style={{ fontFamily: F.code, fontSize: 25, color: '#e2e8f0', fontWeight: 600, whiteSpace: 'nowrap' }}>{g.run}</div>
      </div>
      <Meter k="AGENTS" v={String(m.agents)} />
      <div style={{ width: 2, height: 46, background: '#334155' }} />
      <Meter k="TOKENS" v={fmtTok(m.tokens)} />
      <div style={{ width: 2, height: 46, background: '#334155' }} />
      <Meter k="COST" v={`$${m.cost.toFixed(2)}`} />
    </div>
  );
};

// the run timeline: a live trace of the last ~70 s, scrolling left; one lane per slot, bars labelled with the agent
const Timeline: React.FC<{ props: VideoProps }> = ({ props }) => {
  const T = useCurrentFrame() / FPS; const g = global(props);
  const X0 = 26, W = 1008 - 52, LANES = 6, LH = 28, TOP = 42, WIN = 70, pps = W / WIN;
  const x = (t: number) => X0 + W - (T - t) * pps;
  const ticks: number[] = []; for (let s = Math.floor((T - WIN) / 10) * 10; s <= T; s += 10) ticks.push(s);
  return (
    <div style={{ position: 'absolute', left: 36, right: 36, top: 1622, height: 214, borderRadius: 22, background: P.card, border: `2px solid ${P.line}`, overflow: 'hidden',
      boxShadow: '0 10px 30px rgba(30,41,59,0.10)' }}>
      <div style={{ position: 'absolute', left: 26, top: 10, fontFamily: F.code, fontSize: 15, letterSpacing: 2.5, color: P.muted, fontWeight: 700 }}>RUN TIMELINE</div>
      <div style={{ position: 'absolute', right: 26, top: 10, fontFamily: F.code, fontSize: 15, letterSpacing: 1, color: P.faint, fontWeight: 600 }}>{`t = ${T.toFixed(1)}s`}</div>
      {Array.from({ length: LANES }).map((_, i) => <div key={i} style={{ position: 'absolute', left: X0, width: W, top: TOP + i * LH + LH / 2, height: 1, background: '#eef2f7' }} />)}
      {ticks.map((s) => { const xx = x(s); return xx < X0 ? null : <div key={s} style={{ position: 'absolute', left: xx, top: TOP - 4, width: 1, height: LANES * LH + 8, background: '#e5eaf1' }} />; })}
      {g.act.filter((a) => a.t0 <= T && a.t1 >= T - WIN).map((a, i) => {
        const x0 = Math.max(X0, x(a.t0)), x1 = Math.min(X0 + W, x(Math.min(a.t1, T))); if (x1 - x0 < 1) return null;
        const [c] = ac(a.c); const live = a.t1 > T;
        return <div key={i} style={{ position: 'absolute', left: x0, width: x1 - x0, top: TOP + a.lane * LH + 5, height: LH - 10, borderRadius: 5, background: live ? c : `${c}bb`,
          overflow: 'hidden', display: 'flex', alignItems: 'center', boxShadow: live ? `0 0 12px ${c}66` : undefined }}>
          <span style={{ fontFamily: F.code, fontSize: 12, fontWeight: 700, color: '#fff', paddingLeft: 8, whiteSpace: 'nowrap', opacity: x1 - x0 > 60 ? 1 : 0 }}>{a.label}</span>
        </div>;
      })}
      <div style={{ position: 'absolute', left: X0 + W, top: TOP - 8, width: 3, height: LANES * LH + 14, background: '#ef4444', borderRadius: 2 }} />
    </div>
  );
};

// ------------------------------------------------------------------ background: soft console canvas, drifting dot grid
const Canvas: React.FC<{ props: VideoProps }> = () => {
  const T = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${P.bg} 0%, #e8edf5 60%, ${P.bg2} 100%)`, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: -120, top: -120, width: 1320, height: 2160, transform: `translate(${(T * 6) % 40}px, ${(T * 4) % 40}px)`,
        backgroundImage: 'radial-gradient(circle, rgba(100,116,139,0.22) 2px, transparent 2.6px)', backgroundSize: '40px 40px' }} />
      <div style={{ position: 'absolute', left: -300 + 120 * Math.sin(T * 0.11), top: 300 + 80 * Math.cos(T * 0.09), width: 900, height: 900, borderRadius: 450,
        background: 'radial-gradient(circle, rgba(99,102,241,0.13), rgba(99,102,241,0) 70%)' }} />
      <div style={{ position: 'absolute', right: -320 + 100 * Math.cos(T * 0.1), top: 900 + 90 * Math.sin(T * 0.08), width: 1000, height: 1000, borderRadius: 500,
        background: 'radial-gradient(circle, rgba(13,148,136,0.11), rgba(13,148,136,0) 70%)' }} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ small pieces
const Squircle: React.FC<{ icon: string; size: number; c: string; bg: string }> = ({ icon, size, c, bg }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.3, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
    <Icon name={icon} size={size * 0.56} color={c} stroke={2.2} /></div>
);
const Pill: React.FC<{ text: string; c: string; bg: string; size?: number }> = ({ text, c, bg, size = 16 }) => (
  <span style={{ fontFamily: F.code, fontSize: size, fontWeight: 700, letterSpacing: 1.5, color: c, background: bg, padding: '5px 11px', borderRadius: 999, whiteSpace: 'nowrap', textTransform: 'uppercase' }}>{text}</span>
);
const STATUS: Record<string, [string, string, string]> = {
  idle: ['idle', '#64748b', '#f1f5f9'], planning: ['planning', '#4f46e5', '#e0e7ff'], working: ['working', '#0d9488', '#ccfbf1'], done: ['done', '#16a34a', '#dcfce7'],
  drift: ['drifting', '#dc2626', '#fee2e2'], waiting: ['waiting', '#d97706', '#fef3c7'], merging: ['merging', '#7c3aed', '#ede9fe'], conflict: ['conflict', '#dc2626', '#fee2e2'],
};
const lastAt = (sc: Scene, arr: any[] | undefined, t: number, key: string, dflt: any) => { let v = dflt; (arr || []).forEach((it) => { if (t >= at(sc, it)) v = it[key]; }); return v; };

// ------------------------------------------------------------------ agent pane
const LOGK: Record<string, [string, string]> = { call: ['→', ''], res: ['←', '#64748b'], note: ['•', '#475569'], err: ['!', '#dc2626'], out: ['✓', '#16a34a'], warn: ['▲', '#d97706'] };
const Gauge: React.FC<{ v: number; max: number; c: string }> = ({ v, max, c }) => {
  const col = v > 0.85 ? P.red : v > 0.65 ? '#d97706' : c;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ fontFamily: F.code, fontSize: 15, fontWeight: 700, letterSpacing: 2, color: P.faint }}>CONTEXT</span>
      <div style={{ flex: 1, height: 12, borderRadius: 6, background: '#eef2f7', overflow: 'hidden' }}>
        <div style={{ width: `${v * 100}%`, height: '100%', borderRadius: 6, background: col, boxShadow: v > 0.85 ? `0 0 10px ${P.red}` : undefined }} /></div>
      <span style={{ fontFamily: F.code, fontSize: 17, fontWeight: 700, color: v > 0.85 ? P.red : P.ink2, fontVariantNumeric: 'tabular-nums', minWidth: 62, textAlign: 'right' }}>{fmtTok(v * max)}</span>
    </div>
  );
};
const Pane: React.FC<{ sc: Scene; p: any; t: number; w: number; h: number; enter: boolean; big?: boolean }> = ({ sc, p, t, w, h, enter, big }) => {
  const [c, cL] = ac(p.c);
  const t0 = enter ? at(sc, p) : -1;
  const a = back(ramp(t, t0, 0.6)), o = ramp(t, t0, 0.3);
  if (t < t0) return null;
  const ctxKeys = p.ctx || []; let v = 0, pv = 0, kt = 0;
  ctxKeys.forEach((k: any) => { const tt = at(sc, k); if (t >= tt) { pv = v; v = k.v; kt = tt; } });
  const gv = lerp(pv, v, ease(ramp(t, kt, (ctxKeys.find((k: any) => at(sc, k) === kt)?.d) ?? 2.4)));
  const st = lastAt(sc, p.status, t, 's', p.s0 || 'idle'); const [stT, stC, stB] = STATUS[st] || STATUS.idle;
  const lines = (p.lines || []).filter((l: any) => t >= at(sc, l));
  const fs = big ? 27 : 19, lh = fs * 1.55;
  const maxL = Math.max(1, Math.floor((h - (big ? 190 : 140)) / lh));
  const shown = lines.slice(-maxL);
  const flags = (p.flags || []).filter((f: any) => t >= at(sc, f) && t < until(sc, f));
  const pulse = st === 'working' ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
  const plan = p.plan || [], inbox = (p.inbox || []).filter((m: any) => t >= at(sc, m));
  return (
    <div style={{ width: w, height: h, borderRadius: 22, background: P.card, border: `2px solid ${st === 'drift' || st === 'conflict' ? P.red : P.line}`, opacity: o,
      transform: `scale(${0.9 + 0.1 * a})`, boxShadow: `0 12px 30px rgba(30,41,59,0.10), 0 0 0 ${3 * pulse}px ${c}33`, overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 6, background: c }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: big ? '24px 26px 10px' : '18px 18px 8px' }}>
        <Squircle icon={p.icon || 'bot'} size={big ? 64 : 46} c={c} bg={cL} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: big ? 4 : 8, flex: 1, minWidth: 0 }}>
          <div style={{ lineHeight: 1.05, fontFamily: F.ui, fontWeight: 750, fontSize: big ? 32 : 24, color: P.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          {p.model ? <div style={{ fontFamily: F.code, fontSize: big ? 18 : 15, color: P.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.model}</div> : null}
        </div>
        <Pill text={stT} c={stC} bg={stB} size={big ? 17 : 14} />
      </div>
      <div style={{ padding: big ? '4px 26px 12px' : '2px 18px 8px' }}><Gauge v={gv} max={p.max || 200000} c={c} /></div>
      {plan.length ? (
        <div style={{ display: 'flex', gap: 18, padding: '4px 26px 20px', flex: 1, minHeight: 0 }}>
          <div style={{ flex: 1.1, display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ fontFamily: F.code, fontSize: 15, fontWeight: 700, letterSpacing: 2, color: P.faint }}>PLAN</div>
            {plan.map((it: any, i: number) => {
              const ia = ramp(t, at(sc, it), 0.4); const done = it.done !== undefined && t >= cueT(sc, it.done, 1);
              return <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: ia, transform: `translateX(${(1 - ia) * -14}px)` }}>
                <div style={{ width: 6, height: 26, borderRadius: 3, background: done ? P.green : '#cbd5e1', flexShrink: 0 }} />
                <span style={{ fontFamily: F.ui, fontSize: 21, fontWeight: done ? 650 : 550, color: done ? P.green : P.ink2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.text}</span>
              </div>;
            })}
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
            <div style={{ fontFamily: F.code, fontSize: 15, fontWeight: 700, letterSpacing: 2, color: P.faint }}>{p.inboxTitle || 'INBOX'}</div>
            {inbox.slice(-5).map((m: any, i: number) => {
              const [mc, mL] = ac(m.c); const ia = ease(ramp(t, at(sc, m), 0.45));
              return <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px', borderRadius: 12, background: mL, opacity: ia, transform: `translateY(${(1 - ia) * 26}px)` }}>
                <div style={{ width: 10, height: 10, borderRadius: 5, background: mc, flexShrink: 0 }} />
                <span style={{ fontFamily: F.code, fontSize: 17, fontWeight: 600, color: P.ink2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.text}</span>
              </div>;
            })}
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: big ? 'center' : 'flex-start', padding: big ? '14px 26px 22px' : '4px 18px 16px', overflow: 'hidden' }}>
          {shown.map((l: any, i: number) => {
            const [sym, scol] = LOGK[l.k || 'note'] || LOGK.note; const lt = at(sc, l); const ia = ease(ramp(t, lt, 0.3));
            const typed = l.text.slice(0, Math.max(1, Math.floor((t - lt) * 70)));
            return <div key={i} style={{ display: 'flex', gap: 10, fontFamily: F.code, fontSize: fs, lineHeight: `${lh}px`, opacity: ia, transform: `translateY(${(1 - ia) * 10}px)`, whiteSpace: 'nowrap' }}>
              <span style={{ color: scol || c, fontWeight: 800, width: fs * 0.7, flexShrink: 0 }}>{sym}</span>
              <span style={{ color: l.k === 'err' ? P.red : l.k === 'res' ? P.muted : P.ink2, fontWeight: l.k === 'call' ? 600 : 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{typed}</span>
            </div>;
          })}
        </div>
      )}
      {flags.map((f: any, i: number) => { const fa = back(ramp(t, at(sc, f), 0.4)); return (
        <div key={i} style={{ position: 'absolute', right: 14, bottom: 14 + i * 46, transform: `scale(${fa})`, transformOrigin: 'right bottom', padding: '7px 14px', borderRadius: 12,
          background: f.c === 'green' ? '#dcfce7' : '#fee2e2', color: f.c === 'green' ? P.green : P.red, fontFamily: F.code, fontSize: 18, fontWeight: 800, boxShadow: '0 6px 16px rgba(0,0,0,0.12)' }}>{f.text}</div>); })}
    </div>
  );
};

// floor: a lead pane on top, workers split out below it (up to 3 per row); briefs and summaries travel between them
const Floor: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => {
  const ws = b.workers || []; const gap = 22;
  const leadH = ws.length ? (b.leadH ?? 360) : H;
  const rows = ws.length > 3 ? 2 : ws.length ? 1 : 0;
  const perRow = rows === 2 ? Math.ceil(ws.length / 2) : ws.length;
  const rowH = rows ? (H - leadH - gap * rows) / rows : 0;
  const pos: Record<string, { x: number; y: number; w: number; h: number }> = { [b.lead.id]: { x: 0, y: 0, w: W, h: leadH } };
  ws.forEach((p: any, i: number) => {
    const r = rows === 2 && i >= perRow ? 1 : 0; const inRow = r ? ws.length - perRow : perRow; const k = r ? i - perRow : i;
    const w = (W - gap * (inRow - 1)) / inRow; pos[p.id] = { x: k * (w + gap), y: leadH + gap + r * (rowH + gap), w, h: rowH };
  });
  const enter = b.enter !== false;
  const flows = (b.flows || []).map((f: any) => ({ ...f, t0: at(sc, f), dur: f.dur ?? 1.1 }));
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        {ws.map((p: any) => { const a = pos[b.lead.id], q = pos[p.id]; const tt = enter ? at(sc, p) : -1; if (t < tt) return null;
          const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = q.x + q.w / 2, y2 = q.y; const [c] = ac(p.c);
          return <path key={p.id} d={`M ${x1} ${y1} C ${x1} ${y1 + 60}, ${x2} ${y2 - 60}, ${x2} ${y2}`} stroke={c} strokeOpacity={0.35 * ramp(t, tt, 0.4)} strokeWidth={3} strokeDasharray="8 8" fill="none" />; })}
      </svg>
      {[b.lead, ...ws].map((p: any) => { const q = pos[p.id]; return (
        <div key={p.id} style={{ position: 'absolute', left: q.x, top: q.y }}><Pane sc={sc} p={p} t={t} w={q.w} h={q.h} enter={enter && p !== b.lead ? true : enter && !b.leadStatic} big={p === b.lead && !ws.length} /></div>); })}
      {flows.filter((f: any) => t >= f.t0 && t <= f.t0 + f.dur + 0.2).map((f: any, i: number) => {
        const A = pos[f.from], Bq = pos[f.to]; if (!A || !Bq) return null;
        const p = ease(cl((t - f.t0) / f.dur)); const up = A.y > Bq.y;
        const x1 = A.x + A.w / 2, y1 = up ? A.y : A.y + A.h, x2 = Bq.x + Bq.w / 2, y2 = up ? Bq.y + Bq.h : Bq.y;
        const u = 1 - p, cy1 = y1 + (up ? -60 : 60), cy2 = y2 + (up ? 60 : -60);
        const x = u * u * u * x1 + 3 * u * u * p * x1 + 3 * u * p * p * x2 + p * p * p * x2, y = u * u * u * y1 + 3 * u * u * p * cy1 + 3 * u * p * p * cy2 + p * p * p * y2;
        const [c] = ac(f.c); const fade = 1 - ramp(t, f.t0 + f.dur, 0.2);
        return <div key={i} style={{ position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', opacity: fade, zIndex: 5, display: 'flex', alignItems: 'center', gap: 8,
          padding: '7px 14px', borderRadius: 999, background: c, color: '#fff', fontFamily: F.code, fontSize: 17, fontWeight: 800, whiteSpace: 'nowrap', boxShadow: `0 8px 20px ${c}66` }}>
          {f.label}</div>;
      })}
    </div>
  );
};

// ------------------------------------------------------------------ topology: a pattern drawn as agents and edges
const Topo: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => {
  const nodes: any[] = b.nodes || []; const byId: Record<string, any> = {}; nodes.forEach((n) => { byId[n.id] = n; });
  const seen = (it: any) => ramp(t, at(sc, it), 0.5);
  const edgeGeo = (e: any) => {
    const A = byId[e.a], Bn = byId[e.b]; const bend = e.bend ?? 0;
    const x1 = A.x, y1 = A.y, x2 = Bn.x, y2 = Bn.y; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; const dx = x2 - x1, dy = y2 - y1; const L = Math.hypot(dx, dy) || 1;
    const cx = mx - (dy / L) * bend, cy = my + (dx / L) * bend;
    const pt = (p: number) => ({ x: (1 - p) * (1 - p) * x1 + 2 * (1 - p) * p * cx + p * p * x2, y: (1 - p) * (1 - p) * y1 + 2 * (1 - p) * p * cy + p * p * y2 });
    return { d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`, pt, cx, cy };
  };
  const pulses = (b.pulses || []).flatMap((p: any) => {
    if (p.every) { const out: any[] = []; const t0 = at(sc, p), t1 = until(sc, p, sc.dur); let k = 0; for (let s = t0; s < t1; s += p.every, k++) out.push({ ...p, t0: s, dir: p.alt ? (k % 2 ? -1 : 1) : (p.dir ?? 1), edge: p.edges ? p.edges[k % p.edges.length] : p.edge }); return out; }
    return [{ ...p, t0: at(sc, p) }];
  });
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        {(b.edges || []).map((e: any, i: number) => { const g = edgeGeo(e); const a = seen(e); const [c] = ac(e.c);
          const hot = (e.hot || []).some((h: any) => t >= at(sc, h) && t < until(sc, h));
          return <g key={i} opacity={a}>
            <path d={g.d} stroke={hot ? c : '#94a3b8'} strokeWidth={hot ? 6 : 4} strokeDasharray={e.dash ? '10 10' : undefined} fill="none" strokeLinecap="round" />
          </g>; })}
      </svg>
      {(b.edges || []).filter((e: any) => e.label).map((e: any, i: number) => { const g = edgeGeo(e); const m = g.pt(0.5); const a = seen(e);
        return <div key={i} style={{ position: 'absolute', left: m.x + (e.lx || 0), top: m.y + (e.ly || 0), transform: 'translate(-50%, -50%)', opacity: a, padding: '5px 12px', borderRadius: 10,
          background: P.bg, border: `2px solid ${P.line}`, fontFamily: F.code, fontSize: 17, fontWeight: 700, color: P.muted, whiteSpace: 'nowrap' }}>{e.label}</div>; })}
      {nodes.map((n) => { const a = back(seen(n)); const o = seen(n); const [c, cL] = ac(n.c); const w = n.w ?? 300, h = n.h ?? (n.sub ? 120 : 96);
        const hot = (n.hot || []).some((h2: any) => t >= at(sc, h2) && t < until(sc, h2)); const dim = (n.dim || []).some((h2: any) => t >= at(sc, h2) && t < until(sc, h2));
        return <div key={n.id} style={{ position: 'absolute', left: n.x - w / 2, top: n.y - h / 2, width: w, height: h, opacity: o * (dim ? 0.35 : 1), transform: `scale(${a * (hot ? 1.06 : 1)})`,
          borderRadius: 22, background: P.card, border: `${hot ? 4 : 2}px solid ${hot ? c : P.line}`, boxShadow: hot ? `0 0 0 8px ${c}22, 0 14px 30px rgba(30,41,59,0.14)` : '0 12px 26px rgba(30,41,59,0.10)',
          display: 'flex', alignItems: 'center', gap: 16, padding: '0 20px', zIndex: 2 }}>
          <Squircle icon={n.icon || 'bot'} size={n.sub ? 62 : 54} c={c} bg={cL} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <div style={{ fontFamily: F.ui, fontWeight: 750, fontSize: n.fs ?? 28, color: P.ink, whiteSpace: 'nowrap' }}>{n.label}</div>
            {n.sub ? <div style={{ fontFamily: F.code, fontSize: 17, color: P.muted, whiteSpace: 'nowrap' }}>{n.sub}</div> : null}
            {n.ctx !== undefined ? <div style={{ width: w - 130, height: 10, borderRadius: 5, background: '#eef2f7', overflow: 'hidden' }}><div style={{ width: `${n.ctx * 100 * o}%`, height: '100%', background: c }} /></div> : null}
          </div>
        </div>; })}
      {pulses.filter((p: any) => t >= p.t0 && t <= p.t0 + (p.dur ?? 1.0)).map((p: any, i: number) => {
        const e = (b.edges || []).find((x: any) => x.id === p.edge); if (!e) return null; const g = edgeGeo(e);
        const k = ease(cl((t - p.t0) / (p.dur ?? 1.0))); const m = g.pt(p.dir === -1 ? 1 - k : k); const [c] = ac(p.c || e.c);
        return p.label ? <div key={i} style={{ position: 'absolute', left: m.x, top: m.y, transform: 'translate(-50%, -50%)', zIndex: 4, padding: '6px 13px', borderRadius: 999, background: c, color: '#fff',
          fontFamily: F.code, fontSize: 17, fontWeight: 800, whiteSpace: 'nowrap', boxShadow: `0 8px 18px ${c}66` }}>{p.label}</div>
          : <div key={i} style={{ position: 'absolute', left: m.x - 11, top: m.y - 11, width: 22, height: 22, borderRadius: 11, background: c, zIndex: 1, boxShadow: `0 0 16px ${c}` }} />;
      })}
      {(b.badges || []).map((bd: any, i: number) => { const t0 = at(sc, bd), t1 = until(sc, bd); if (t < t0 || t > t1 + 0.4) return null; const n = byId[bd.node];
        const a = back(ramp(t, t0, 0.4)) * (1 - ramp(t, t1, 0.3)); const [c] = ac(bd.c); const h = n.h ?? (n.sub ? 120 : 96);
        return <div key={i} style={{ position: 'absolute', left: n.x + (bd.dx ?? 0), top: n.y - h / 2 - 22 + (bd.dy ?? 0), transform: `translate(-50%, -50%) scale(${a})`, zIndex: 5, padding: '6px 14px', borderRadius: 999,
          background: c, color: '#fff', fontFamily: F.code, fontSize: 16, fontWeight: 800, letterSpacing: 1.5, whiteSpace: 'nowrap', textTransform: 'uppercase' }}>{bd.text}</div>; })}
      {(b.counters || []).map((cn: any, i: number) => { const a = seen(cn); const steps = cn.steps || []; let v = cn.v0 ?? '';
        steps.forEach((s: any) => { if (t >= at(sc, s)) v = s.v; }); const [c] = ac(cn.c);
        return <div key={i} style={{ position: 'absolute', left: cn.x, top: cn.y, transform: 'translate(-50%, -50%)', opacity: a, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <div style={{ fontFamily: F.code, fontSize: 16, fontWeight: 700, letterSpacing: 2, color: P.muted }}>{cn.label}</div>
          <div style={{ fontFamily: F.ui, fontSize: cn.fs ?? 54, fontWeight: 800, color: c, fontVariantNumeric: 'tabular-nums' }}>{v}</div></div>; })}
    </div>
  );
};

// ------------------------------------------------------------------ light code editor + terminal underneath
const KW = new Set(['from', 'import', 'def', 'return', 'print', 'None', 'True', 'False', 'class', 'for', 'in', 'if', 'else', 'elif', 'async', 'await', 'with', 'as', 'and', 'or', 'not', 'while', 'lambda']);
type Tok = { t: string; c: string; w?: number };
const hlPy = (s: string): Tok[] => {
  const out: Tok[] = []; const re = /(#.*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g; let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m[1]) out.push({ t: m[1], c: '#94a3b8' }); else if (m[2]) out.push({ t: m[2], c: '#b45309' }); else if (m[3]) out.push({ t: m[3], c: '#0284c7' });
    else if (m[4]) { const rest = s.slice(re.lastIndex); out.push({ t: m[4], c: KW.has(m[4]) ? '#7c3aed' : /^\s*\(/.test(rest) ? '#2563eb' : /^\s*=[^=]/.test(rest) ? '#0d9488' : P.ink, w: KW.has(m[4]) ? 700 : 500 }); }
    else out.push({ t: m[0], c: P.ink2 });
  }
  return out;
};
const sliceToks = (toks: Tok[], n: number) => { const o: Tok[] = []; let k = n; for (const tk of toks) { if (k <= 0) break; o.push({ ...tk, t: tk.t.slice(0, k) }); k -= tk.t.length; } return o; };
const Code: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => {
  const lines: string[] = b.lines || []; const t0 = at(sc, b); const cps = b.cps ?? 55; const LH = 40, fs = 24;
  let budget = Math.max(0, (t - t0) * cps); const shown: { toks: Tok[]; done: boolean }[] = [];
  for (const l of lines) { if (budget <= 0 && shown.length) break; const n = Math.min(l.length, Math.floor(budget)); shown.push({ toks: sliceToks(hlPy(l), Math.max(n, 0)), done: n >= l.length }); budget -= l.length + 4; if (n < l.length) break; }
  const lit = (i: number) => (b.lit || []).reduce((m: number, h: any) => (h.lines.includes(i) ? Math.max(m, ramp(t, at(sc, h), 0.3) * (1 - ramp(t, until(sc, h), 0.3))) : m), 0);
  const edH = 86 + lines.length * LH + 24; const term = b.term; const tt0 = term ? at(sc, term) : 1e9; const ta = ease(ramp(t, tt0, 0.5));
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      <div style={{ width: W, height: edH, borderRadius: 24, background: '#fbfcfe', border: `2px solid ${P.line}`, boxShadow: '0 18px 40px rgba(30,41,59,0.14)', overflow: 'hidden' }}>
        <div style={{ height: 62, display: 'flex', alignItems: 'center', gap: 10, padding: '0 22px', borderBottom: `2px solid ${P.line}`, background: '#f4f6fa' }}>
          {['#f87171', '#fbbf24', '#34d399'].map((c) => <div key={c} style={{ width: 15, height: 15, borderRadius: 8, background: c }} />)}
          <div style={{ marginLeft: 16, padding: '7px 16px', borderRadius: 10, background: '#fff', border: `2px solid ${P.line}`, fontFamily: F.code, fontSize: 19, fontWeight: 600, color: P.ink2 }}>{b.file || 'main.py'}</div>
        </div>
        <div style={{ position: 'relative', padding: '14px 0' }}>
          {shown.map((l, i) => { const la = lit(i); return (
            <div key={i} style={{ display: 'flex', height: LH, alignItems: 'center', background: la > 0 ? `#6366f1${hex(la * 0.14)}` : 'transparent', borderLeft: `5px solid ${la > 0 ? '#6366f1' : 'transparent'}` }}>
              <span style={{ width: 62, textAlign: 'right', paddingRight: 20, fontFamily: F.code, fontSize: 18, color: '#b6c0cf' }}>{i + 1}</span>
              <span style={{ fontFamily: F.code, fontSize: fs, whiteSpace: 'pre' }}>{l.toks.map((k, j) => <span key={j} style={{ color: k.c, fontWeight: k.w || 500 }}>{k.t}</span>)}
                {!l.done || (i === shown.length - 1 && t < tt0) ? <span style={{ display: 'inline-block', width: 3, height: 28, marginLeft: 1, background: '#4f46e5', verticalAlign: 'middle', opacity: Math.floor(t * 2.4) % 2 ? 1 : 0.2 }} /> : null}</span>
            </div>); })}
        </div>
      </div>
      {term ? (
        <div style={{ position: 'absolute', left: 30, right: 30, top: edH + 26, height: Math.min(300, Math.max(160, H - edH - 26)), borderRadius: 22, background: P.dark, opacity: ta, transform: `translateY(${(1 - ta) * 40}px)`,
          boxShadow: '0 18px 40px rgba(15,23,42,0.35)', padding: '20px 26px', overflow: 'hidden' }}>
          <div style={{ fontFamily: F.code, fontSize: 22, color: '#e2e8f0', whiteSpace: 'pre' }}><span style={{ color: '#34d399' }}>$ </span>{term.cmd.slice(0, Math.floor((t - tt0) * 40))}</div>
          {(term.out || []).filter((o: any) => t >= at(sc, o)).map((o: any, i: number) => { const oa = ease(ramp(t, at(sc, o), 0.3));
            return <div key={i} style={{ fontFamily: F.code, fontSize: 21, lineHeight: '34px', marginTop: 6, color: o.c === 'dim' ? '#94a3b8' : o.c === 'hi' ? '#a5b4fc' : '#e2e8f0', opacity: oa, whiteSpace: 'pre-wrap' }}>{o.text}</div>; })}
        </div>) : null}
    </div>
  );
};

// ------------------------------------------------------------------ stat: a big number, comparison bars, a source line
const Stat: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => {
  const big = b.big; const bars: any[] = b.bars || []; const max = b.max ?? Math.max(...bars.map((x) => x.v), 1);
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, borderRadius: 28, background: P.card, border: `2px solid ${P.line}`, boxShadow: '0 18px 40px rgba(30,41,59,0.12)', padding: '44px 46px', display: 'flex', flexDirection: 'column', gap: 26, justifyContent: 'space-between' }}>
      {b.kicker ? <div style={{ fontFamily: F.code, fontSize: 18, fontWeight: 700, letterSpacing: 2.5, color: P.muted }}>{b.kicker}</div> : null}
      {big ? (() => { const p = ease(ramp(t, at(sc, big), 1.6)); const [c] = ac(big.c); const v = big.value * p;
        return <div style={{ display: 'flex', alignItems: 'baseline', gap: 18, opacity: ramp(t, at(sc, big), 0.3) }}>
          <span style={{ fontFamily: F.ui, fontSize: big.fs ?? 150, fontWeight: 850, color: c, letterSpacing: -5, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{`${big.prefix || ''}${v.toFixed(big.decimals ?? 0)}${big.suffix || ''}`}</span>
          <span style={{ fontFamily: F.ui, fontSize: 30, fontWeight: 650, color: P.ink2, lineHeight: 1.15 }}>{big.label}</span></div>; })() : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 34 }}>
        {bars.map((x, i) => { const p = ease(ramp(t, at(sc, x), 1.1)); const [c, cL] = ac(x.c); const a = b.pre ? 0.55 + 0.45 * ramp(t, at(sc, x), 0.3) : ramp(t, at(sc, x), 0.3);
          return <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: a }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.ui, fontSize: 31, fontWeight: 650, color: P.ink2 }}><span>{x.label}</span>
              <span style={{ fontFamily: F.code, fontWeight: 800, color: c }}>{x.text ?? x.v}</span></div>
            <div style={{ height: 48, borderRadius: 12, background: cL, overflow: 'hidden' }}><div style={{ width: `${(x.v / max) * 100 * p}%`, height: '100%', borderRadius: 10, background: c }} /></div>
          </div>; })}
      </div>
      {b.note ? (() => { const a = ramp(t, at(sc, b.note), 0.5); const [c, cL] = ac(b.note.c); return <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 22px', borderRadius: 18, background: cL, opacity: a, transform: `translateY(${(1 - a) * 16}px)` }}>
        <Icon name={b.note.icon || 'info'} size={34} color={c} stroke={2.2} /><span style={{ fontFamily: F.ui, fontSize: 27, fontWeight: 650, color: P.ink }}>{b.note.text}</span></div>; })() : null}
      {b.source ? <div style={{ fontFamily: F.code, fontSize: 17, color: P.faint, opacity: ramp(t, 0.6, 0.6) }}>{b.source}</div> : null}
    </div>
  );
};

// ------------------------------------------------------------------ list / groups / split / chips / table
const List: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => (
  <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', flexDirection: 'column', gap: b.gap ?? 18, justifyContent: b.fill ? 'space-between' : 'flex-start' }}>
    {b.title ? <div style={{ fontFamily: F.code, fontSize: 19, fontWeight: 700, letterSpacing: 2.5, color: P.muted, marginBottom: 4 }}>{b.title}</div> : null}
    {(b.items || []).map((it: any, i: number) => { const a0 = ease(ramp(t, at(sc, it), 0.5)); const a = b.pre ? 0.72 + 0.28 * a0 : a0; const [c, cL] = ac(it.c); const hot = t >= at(sc, it) && t < (b.items[i + 1] ? at(sc, b.items[i + 1]) : 1e9);
      return <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 22, padding: b.fill ? '30px 28px' : '20px 26px', borderRadius: 22, background: P.card, border: `${hot ? 3 : 2}px solid ${hot ? c : P.line}`,
        boxShadow: hot ? `0 14px 32px ${c}30` : '0 10px 24px rgba(30,41,59,0.08)', opacity: a, transform: `translateX(${(b.pre ? 0 : 1 - a0) * 60}px)` }}>
        <Squircle icon={it.icon || 'check'} size={66} c={c} bg={cL} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <div style={{ fontFamily: F.ui, fontSize: it.fs ?? 32, fontWeight: 750, color: P.ink, lineHeight: 1.15 }}>{it.text}</div>
          {it.sub ? <div style={{ fontFamily: F.code, fontSize: 19, color: P.muted, lineHeight: 1.3 }}>{it.sub}</div> : null}</div>
      </div>; })}
  </div>
);
const Groups: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => (
  <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', flexDirection: 'column', gap: 20 }}>
    {(b.groups || []).map((g: any, i: number) => { const a = ease(ramp(t, at(sc, g), 0.5)); const [c, cL] = ac(g.c);
      const hot = (g.hot || []).some((h: any) => t >= at(sc, h) && t < until(sc, h));
      return <div key={i} style={{ borderRadius: 24, background: P.card, paddingBottom: 26, border: `${hot ? 4 : 2}px solid ${hot ? c : P.line}`, borderLeft: `10px solid ${c}`, boxShadow: hot ? `0 16px 36px ${c}33` : undefined, padding: '20px 26px', opacity: a, transform: `translateY(${(1 - a) * 40}px) scale(${hot ? 1.02 : 1})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12 }}><Squircle icon={g.icon || 'alert-triangle'} size={52} c={c} bg={cL} />
          <div style={{ fontFamily: F.ui, fontSize: 34, fontWeight: 780, color: P.ink }}>{g.title}</div>
          {g.count ? <span style={{ marginLeft: 'auto' }}><Pill text={g.count} c={c} bg={cL} size={16} /></span> : null}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {(g.items || []).map((x: string, j: number) => { const ia = ramp(t, at(sc, g) + 0.35 + j * 0.22, 0.3);
            return <span key={j} style={{ fontFamily: F.code, fontSize: 23, fontWeight: 600, color: P.ink2, background: '#f1f5f9', borderRadius: 10, padding: '9px 15px', opacity: ia }}>{x}</span>; })}
        </div></div>; })}
  </div>
);
const Split: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => {
  const side = (s: any, i: number) => { const a = ease(ramp(t, at(sc, s), 0.5)); const [c, cL] = ac(s.c);
    return <div key={i} style={{ flex: 1, borderRadius: 26, background: P.card, border: `2px solid ${P.line}`, borderTop: `10px solid ${c}`, padding: '30px 26px 44px', display: 'flex', flexDirection: 'column', gap: 16, justifyContent: 'space-between',
      opacity: a, transform: `translateY(${(1 - a) * 50}px)`, boxShadow: '0 14px 30px rgba(30,41,59,0.10)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><Squircle icon={s.icon || 'check'} size={58} c={c} bg={cL} /><div style={{ fontFamily: F.ui, fontSize: 34, fontWeight: 800, color: P.ink }}>{s.title}</div></div>
      {(s.items || []).map((x: any, j: number) => { const ia = b.pre ? 0.72 + 0.28 * ramp(t, at(sc, x), 0.4) : ramp(t, at(sc, x), 0.4);
        return <div key={j} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', opacity: ia, padding: '18px 18px', borderRadius: 16, background: `${c}12`, border: `2px solid ${c}30` }}>
          <div style={{ width: 12, height: 12, borderRadius: 6, background: c, marginTop: 12, flexShrink: 0 }} />
          <span style={{ fontFamily: F.ui, fontSize: 33, fontWeight: 650, color: P.ink2, lineHeight: 1.25 }}>{x.text}</span></div>; })}
    </div>; };
  return <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', gap: 22 }}>{[b.left, b.right].map(side)}</div>;
};
const Chips: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => (
  <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', gap: 18 }}>
    {(b.items || []).map((it: any, i: number) => { const a = back(ramp(t, at(sc, it), 0.5)); const [c, cL] = ac(it.c); const bad = it.bad !== undefined && t >= cueT(sc, it.bad, 1);
      return <div key={i} style={{ flex: 1, borderRadius: 22, background: P.card, border: `${bad ? 4 : 2}px solid ${bad ? P.red : P.line}`, padding: '18px 18px', display: 'flex', flexDirection: 'column', gap: 10,
        opacity: ramp(t, at(sc, it), 0.3), transform: `scale(${a})`, boxShadow: '0 12px 26px rgba(30,41,59,0.10)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ width: 14, height: 14, borderRadius: 7, background: c }} />
          <span style={{ fontFamily: F.ui, fontSize: 23, fontWeight: 750, color: P.ink, whiteSpace: 'nowrap' }}>{it.title}</span></div>
        <div style={{ fontFamily: F.code, fontSize: 19, color: P.muted }}>{it.k}</div>
        <div style={{ fontFamily: F.code, fontSize: 25, fontWeight: 800, color: bad ? P.red : c, background: bad ? '#fee2e2' : cL, borderRadius: 10, padding: '8px 12px', whiteSpace: 'nowrap' }}>{it.text}</div>
      </div>; })}
  </div>
);
const Table: React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }> = ({ sc, b, t, W, H }) => {
  const cols = b.head.length; const cw = [1.25, ...Array(cols - 1).fill(1)]; const tot = cw.reduce((x, y) => x + y, 0);
  const st = b.stamp; const sa = st ? back(ramp(t, at(sc, st), 0.45)) : 0;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, borderRadius: 26, background: P.card, border: `2px solid ${P.line}`, boxShadow: '0 16px 36px rgba(30,41,59,0.12)', overflow: 'hidden' }}>
      <div style={{ display: 'flex', background: '#f4f6fa', borderBottom: `2px solid ${P.line}` }}>
        {b.head.map((h: string, i: number) => <div key={i} style={{ width: (W * cw[i]) / tot, padding: '18px 20px', fontFamily: F.code, fontSize: 18, fontWeight: 700, letterSpacing: 1.5, color: P.muted, textTransform: 'uppercase' }}>{h}</div>)}
      </div>
      {(b.rows || []).map((r: any, i: number) => { const a = ramp(t, at(sc, r), 0.4); const bad = r.badCue !== undefined && t >= cueT(sc, r.badCue, 1);
        return <div key={i} style={{ display: 'flex', borderBottom: `2px solid #eef2f7`, opacity: a, transform: `translateX(${(1 - a) * -30}px)` }}>
          {r.cells.map((c: string, j: number) => { const isBad = bad && (r.bad || []).includes(j);
            return <div key={j} style={{ width: (W * cw[j]) / tot, padding: '18px 20px', fontFamily: j ? F.code : F.ui, fontSize: j ? 22 : 25, fontWeight: j ? 700 : 700, color: isBad ? P.red : j ? P.ink2 : P.ink,
              background: isBad ? `#fee2e2` : 'transparent', whiteSpace: 'nowrap' }}>{c}</div>; })}
        </div>; })}
      {st ? <div style={{ position: 'absolute', left: '50%', bottom: 40, transform: `translateX(-50%) rotate(-4deg) scale(${sa})`, padding: '14px 30px', borderRadius: 16, border: `5px solid ${P.red}`,
        color: P.red, fontFamily: F.code, fontSize: 34, fontWeight: 900, letterSpacing: 3, background: 'rgba(255,255,255,0.92)', whiteSpace: 'nowrap' }}>{st.text}</div> : null}
    </div>
  );
};

const BLOCKS: Record<string, React.FC<{ sc: Scene; b: any; t: number; W: number; H: number }>> = { floor: Floor, topo: Topo, code: Code, stat: Stat, list: List, groups: Groups, split: Split, chips: Chips, table: Table };

// ------------------------------------------------------------------ scene: chapter + headline, then the stage blocks
const STAGE_TOP = 350, STAGE_H = 1070, STAGE_W = 1000;
const camAt = (sc: Scene, keys: any[], t: number) => {
  let cur = { z: 1, x: 0, y: 0 }, prev = cur, kt = -1, d = 1.4;
  keys.forEach((k) => { const tt = at(sc, k); if (t >= tt) { prev = cur; cur = { z: k.z ?? 1, x: k.x ?? 0, y: k.y ?? 0 }; kt = tt; d = k.d ?? 1.4; } });
  const p = kt < 0 ? 1 : ease(ramp(t, kt, d));
  return { z: lerp(prev.z, cur.z, p), x: lerp(prev.x, cur.x, p), y: lerp(prev.y, cur.y, p) };
};
const Scene_: React.FC<SceneProps> = ({ scene, index }) => {
  const f = useCurrentFrame(); const lead = index > 0 ? 0.32 : 0; const t = f / FPS - lead;
  const af: any = (scene as any).af || {}; const [c] = ac(af.c || 'lead');
  const a = ease(cl((f - 2) / 14));
  const cam = camAt(scene, af.cam || [], t);
  const drift = { x: 5 * Math.sin(t * 0.5 + index), y: 4 * Math.sin(t * 0.37 + index * 2) };
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 44, right: 44, top: 148, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: a, transform: `translateX(${(1 - a) * -20}px)` }}>
          <span style={{ fontFamily: F.code, fontSize: 24, fontWeight: 800, color: '#fff', background: c, borderRadius: 10, padding: '4px 12px' }}>{String(index + 1).padStart(2, '0')}</span>
          <span style={{ fontFamily: F.code, fontSize: 22, fontWeight: 700, letterSpacing: 3, color: P.muted, textTransform: 'uppercase' }}>{af.kicker || ''}</span>
        </div>
        <Headline text={scene.headline} style={{ fontFamily: F.ui, fontSize: (() => { const n = scene.headline.replace(/\*/g, '').length; return n <= 21 ? 80 : n <= 26 ? 70 : 62; })(), fontWeight: 820, color: P.ink, lineHeight: 1.02, letterSpacing: -2.5, opacity: a, transform: `translateY(${(1 - a) * 16}px)` }}
          keyStyle={{ color: c }} />
      </div>
      <div style={{ position: 'absolute', left: 16, top: STAGE_TOP - 24, width: STAGE_W + 48, height: STAGE_H + 48, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 24, top: 24, width: STAGE_W, height: STAGE_H, transformOrigin: '50% 50%',
        transform: `translate(${drift.x}px, ${drift.y}px) scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)` }}>
        {(af.blocks || []).map((b: any, i: number) => {
          const C = BLOCKS[b.kind]; if (!C) return null;
          const t0 = b.enter === false ? -1 : at(scene, b); const t1 = b.out !== undefined ? cueT(scene, b.out, 1) : 1e9;
          const ea = b.enter === false ? 1 : ease(ramp(t, t0, 0.55)); const eo = 1 - ramp(t, t1, 0.45);
          if (t < t0 - 0.01 || eo <= 0) return null;
          const y = b.y ?? 0, h = b.h ?? STAGE_H - y, x = b.x ?? 0, w = b.w ?? STAGE_W - x;
          return <div key={i} style={{ position: 'absolute', left: x, top: y, width: w, height: h, opacity: Math.min(ramp(t, t0, 0.3), eo) * (b.enter === false ? 1 : 1),
            transform: `translateY(${(1 - ea) * 46 - (1 - eo) * 30}px) scale(${0.965 + 0.035 * ea})`, zIndex: b.z ?? i }}>
            <C sc={scene} b={b} t={t} W={w} H={h} /></div>;
        })}
      </div>
      </div>
    </AbsoluteFill>
  );
};

const Overlay: React.FC<{ props: VideoProps }> = ({ props }) => <><RunBar props={props} /><Timeline props={props} /></>;

export const agentFloor: StyleDef = {
  Scene: Scene_, Background: Canvas, Overlay,
  captions: { variant: 'bold', y: 1545, key: '#a5b4fc', font: `'Inter Var', Inter, sans-serif`, bg: 'rgba(15,23,42,0.90)' },
};

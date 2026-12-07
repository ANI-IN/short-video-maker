// protocol-map: a system explained as a living map. One continuous "world" on a warm paper table (agents, servers,
// companies, wires) is filmed by a virtual camera that flies, tilts and drifts across it for the whole video; JSON-RPC
// packets travel the wires, nodes pop in as they are named, speech bubbles show agents talking. Over the map, panels
// slide in on a 3D swing: a light code editor, a dark terminal, wire messages, an Agent Card, a task state machine,
// comparison tables. A "wire inspector" under the captions logs every protocol message as it happens.
//
// Layout (1080x1920): chapter + headline y 90-300 · panels y 300-1380 · captions ~y 1470-1590 · wire inspector y 1640-1870.
// Storyboard: scene.pm = { ch, cam, show, hide, focus, packets, ambient, bubbles, chat, log, insets } and the first scene
// carries pm.world = { nodes, wires } (docs/storyboard.md, "protocol-map"). Every cue is a spoken word.
import React, { useMemo } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import type { SceneProps, StyleDef, VideoProps, Scene } from '../lib/types';
import { F } from '../lib/fonts';
import { Icon, Headline } from '../lib/util';

const FPS = 30;
const P = {
  paper: '#f1ece2', paper2: '#e6dece', ink: '#1c2130', ink2: '#3a4050', muted: '#7a7368', line: '#d3c9b6', card: '#fffdf8',
  mcp: '#0b8c80', mcpL: '#d3eee8', a2a: '#de4f39', a2aL: '#fbe1d9', host: '#5a4fc4', hostL: '#e7e3fb', gold: '#c98a12', goldL: '#fbefd2',
  mess: '#a1988a', red: '#cf3a2e', green: '#2c9a58',
};
const COL: Record<string, [string, string]> = { mcp: [P.mcp, P.mcpL], a2a: [P.a2a, P.a2aL], host: [P.host, P.hostL], gold: [P.gold, P.goldL], ink: [P.ink, '#e9e4da'], muted: [P.muted, '#ece6db'], red: [P.red, '#f8dcd8'], green: [P.green, '#d9f0e2'] };
const col = (k?: string) => COL[k || 'ink'] || COL.ink;
const CX = 540, CY = 860;
const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ramp = (t: number, a: number, d = 0.5) => cl((t - a) / d);
const back = (x: number) => { const c = 1.4; x = cl(x); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const rand = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// ------------------------------------------------------------------ cues: "word" (first word starting with it), "word#2"
// (its 2nd occurrence), a number of seconds (negative: from the scene's end), else a fraction of the scene
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export const cueT = (sc: Scene, cue: any, frac = 0): number => {
  if (typeof cue === 'number') return cue >= 0 ? cue : sc.dur + cue;
  if (cue) {
    const [c, n] = String(cue).split('#'); const k = norm(c); let need = parseInt(n || '1', 10);
    for (const w of sc.words || []) if (norm(w.w).startsWith(k) && --need === 0) return w.s;
  }
  return sc.dur * frac;
};
const at = (sc: Scene, it: any, frac = 0) => cueT(sc, it?.cue, it?.frac ?? frac);

// ------------------------------------------------------------------ the world model, built once from the storyboard
type Node = any; type Wire = any;
type Built = {
  nodes: Node[]; wires: Wire[]; byId: Record<string, any>;
  reveal: Record<string, number>; hideAt: Record<string, number>; ev: Record<string, { t: number; on: boolean }[]>;
  focus: { id: string; t0: number; t1: number; c?: string }[];
  keys: any[]; packets: any[]; bubbles: any[]; chat: any[]; log: any[];
};
function build(props: VideoProps): Built {
  const sc0 = props.scenes.find((s: any) => s.pm && s.pm.world) as any;
  const world = sc0 ? sc0.pm.world : { nodes: [], wires: [] };
  const nodes: Node[] = world.nodes || [], wires: Wire[] = world.wires || [];
  const byId: Record<string, any> = {}; nodes.forEach((n) => { byId[n.id] = n; }); wires.forEach((w) => { byId[w.id] = w; });
  const ids = (x: any): string[] => ([] as string[]).concat(x).flatMap((id: string) => id.endsWith('*') ? Object.keys(byId).filter((k) => k.startsWith(id.slice(0, -1))) : [id]);
  const B: Built = { nodes, wires, byId, reveal: {}, hideAt: {}, ev: {}, focus: [], keys: [], packets: [], bubbles: [], chat: [], log: [] };
  props.scenes.forEach((sc: any) => {
    const pm = sc.pm; if (!pm) return;
    const g = (it: any, frac = 0) => sc.start + at(sc, it, frac);
    (pm.show || []).forEach((it: any) => { const t = g(it); ids(it.id).forEach((id, k) => { const tt = t + (it.stagger || 0) * k; B.reveal[id] = Math.min(B.reveal[id] ?? 1e9, tt); (B.ev[id] = B.ev[id] || []).push({ t: tt, on: true }); }); });
    (pm.hide || []).forEach((it: any) => { const t = g(it); ids(it.id).forEach((id) => { B.hideAt[id] = t; (B.ev[id] = B.ev[id] || []).push({ t, on: false }); }); });
    (pm.focus || []).forEach((it: any) => { const t0 = g(it); const t1 = it.until !== undefined ? sc.start + cueT(sc, it.until, 1) : sc.start + sc.dur; ids(it.id).forEach((id) => B.focus.push({ id, t0, t1, c: it.c })); });
    (pm.cam || []).forEach((k: any) => B.keys.push({ ...k, t: g(k), d: k.d ?? 1.8 }));
    (pm.packets || []).forEach((p: any) => B.packets.push({ ...p, t: g(p), dur: p.dur ?? 1.15 }));
    (pm.ambient || []).forEach((a: any) => {
      const t0 = g(a, 0), t1 = a.until !== undefined ? sc.start + cueT(sc, a.until, 1) : sc.start + sc.dur;
      const every = a.every ?? 1.4; let k = 0;
      for (let t = t0 + (a.offset ?? 0); t < t1; t += every, k++) B.packets.push({ wire: a.wire, t, dur: a.dur ?? 1.1, dir: a.alt ? (k % 2 ? -1 : 1) : (a.dir ?? 1), label: a.labels ? a.labels[k % a.labels.length] : a.label, small: a.small });
    });
    (pm.bubbles || []).forEach((b: any) => B.bubbles.push({ ...b, t0: g(b), t1: b.until !== undefined ? sc.start + cueT(sc, b.until, 1) : sc.start + sc.dur + (b.hold ?? 0) }));
    (pm.chat || []).forEach((m: any) => B.chat.push({ ...m, t: g(m) }));
    (pm.log || []).forEach((l: any) => B.log.push({ ...l, t: g(l) }));
  });
  Object.values(B.ev).forEach((l) => l.sort((a, b) => a.t - b.t));
  B.keys.sort((a, b) => a.t - b.t); B.log.sort((a, b) => a.t - b.t);
  // the camera key's world point is shown at screen y `sy` (default CY): shift its target by (sy - CY) / z
  B.keys = B.keys.map((k) => ({ ...k, y: k.y - ((k.sy ?? CY) - CY) / (k.z ?? 1), x: k.x - ((k.sx ?? CX) - CX) / (k.z ?? 1) }));
  return B;
}

// a node or wire can be shown, hidden and shown again: the window that contains T (or the last one before it)
const win = (B: Built, id: string, T: number): { r?: number; h?: number } => {
  const l = B.ev[id]; if (!l) return {};
  let r: number | undefined, h: number | undefined;
  for (const e of l) { if (e.t > T) break; if (e.on) { if (r === undefined || h !== undefined) { r = e.t; h = undefined; } } else if (r !== undefined) h = e.t; }
  return { r, h };
};

// ------------------------------------------------------------------ camera: eased flights between keys + constant drift
const CAMF = ['x', 'y', 'z', 'tilt', 'roll'] as const;
function camera(keys: any[], T: number) {
  const base = { x: 0, y: 0, z: 0.6, tilt: 0, roll: 0 };
  if (!keys.length) return base;
  const full = (k: any, prev: any) => { const o: any = {}; CAMF.forEach((f) => { o[f] = k[f] ?? prev[f]; }); return o; };
  const mix = (A: any, Bc: any, p: number) => { const o: any = {}; CAMF.forEach((f) => { o[f] = f === 'z' ? Math.exp(lerp(Math.log(A.z), Math.log(Bc.z), p)) : lerp(A[f], Bc[f], p); }); return o; };
  let start = full(keys[0], base); let target = start; let t0 = keys[0].t, d = keys[0].d;
  for (let i = 1; i < keys.length; i++) {
    if (keys[i].t > T) break;
    const now = mix(start, target, inOut(cl((keys[i].t - t0) / d)));   // where the previous flight had got to
    start = now; target = full(keys[i], now); t0 = keys[i].t; d = keys[i].d;
  }
  const c: any = mix(start, target, inOut(cl((T - t0) / d)));
  // handheld-free but never still: slow drift on every axis
  c.x += 26 * Math.sin(T * 0.31) / c.z; c.y += 18 * Math.sin(T * 0.23 + 1.3) / c.z;
  c.roll += 0.7 * Math.sin(T * 0.17 + 0.4); c.tilt += 1.2 * Math.sin(T * 0.21 + 2.1); c.z *= 1 + 0.018 * Math.sin(T * 0.37);
  return c;
}

// ------------------------------------------------------------------ wire geometry (cubic bezier between node edges)
function geom(w: Wire, byId: Record<string, any>) {
  const A = byId[w.a], Bn = byId[w.b];
  if (!A || !Bn) return null;
  const ax = A.x + (w.ax || 0), ay = A.y + (w.ay || 0), bx = Bn.x + (w.bx || 0), by = Bn.y + (w.by || 0);
  const dx = bx - ax, dy = by - ay;
  const vert = w.vert ?? Math.abs(dy) > Math.abs(dx) * 0.6;
  let p1, p2, c1, c2;
  if (vert) {
    const s = Math.sign(dy) || 1;
    p1 = [ax, ay + s * (A.h || 0) / 2]; p2 = [bx, by - s * (Bn.h || 0) / 2];
    const m = (p2[1] - p1[1]) * 0.55; c1 = [p1[0], p1[1] + m]; c2 = [p2[0], p2[1] - m];
  } else {
    const s = Math.sign(dx) || 1;
    p1 = [ax + s * (A.w || 0) / 2, ay]; p2 = [bx - s * (Bn.w || 0) / 2, by];
    const m = (p2[0] - p1[0]) * 0.5; c1 = [p1[0] + m, p1[1] + (w.arc || 0)]; c2 = [p2[0] - m, p2[1] + (w.arc || 0)];
  }
  if (w.wob) { c1 = [c1[0] + w.wob[0], c1[1] + w.wob[1]]; c2 = [c2[0] - w.wob[1], c2[1] + w.wob[0]]; }
  const pt = (t: number) => { const u = 1 - t; return [u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]; };
  return { d: `M${p1[0]},${p1[1]} C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`, pt };
}

// ------------------------------------------------------------------ syntax colouring
type Tok = { t: string; c: string; w?: number };
const LIGHT = { kw: '#8a3fb8', str: '#2f8a3e', num: '#c2571a', fn: '#2563c9', com: '#9a9184', text: '#1f2433', key: '#9b2c6f', punc: '#7a7368', dec: '#b7791f', cls: '#0b7f8a' };
const DARK = { kw: '#c792ea', str: '#a5d6a7', num: '#f7a26b', fn: '#82aaff', com: '#6b7385', text: '#e3e7ef', key: '#7fdbca', punc: '#8a93a6', dec: '#ffcb6b', cls: '#7fdbca' };
const PY_KW = new Set('def class return import from as for in if elif else with not and or is None True False lambda yield try except raise while async await'.split(' '));
function hlPy(line: string, pal: any): Tok[] {
  const out: Tok[] = [];
  const re = /(#.*$)|("""[^]*?(?:"""|$)|"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(@[\w.]+(?:\(\))?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const [s, com, str, dec, num, id] = m;
    if (com) out.push({ t: s, c: pal.com });
    else if (str) out.push({ t: s, c: pal.str });
    else if (dec) out.push({ t: s, c: pal.dec, w: 600 });
    else if (num) out.push({ t: s, c: pal.num });
    else if (id) {
      const next = line.slice(re.lastIndex).match(/^\s*\(/);
      out.push({ t: s, c: PY_KW.has(s) ? pal.kw : /^[A-Z][a-z]\w*$/.test(s) ? pal.cls : next ? pal.fn : pal.text, w: PY_KW.has(s) ? 600 : 400 });
    } else out.push({ t: s, c: pal.text });
  }
  return out;
}
function hlJson(line: string, pal: any): Tok[] {
  const out: Tok[] = [];
  const re = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\b\d+(?:\.\d+)?\b)|\b(true|false|null)\b|([{}\[\],:])|(\s+)|([^\s"{}\[\],:]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const [s, str, colon, num, kw, punc] = m;
    if (str && colon) { out.push({ t: str, c: pal.key }); out.push({ t: colon, c: pal.punc }); }
    else if (str) out.push({ t: s, c: pal.str });
    else if (num) out.push({ t: s, c: pal.num });
    else if (kw) out.push({ t: s, c: pal.kw });
    else if (punc) out.push({ t: s, c: pal.punc });
    else out.push({ t: s, c: pal.text });
  }
  return out;
}
function hlShell(line: string, pal: any): Tok[] {
  if (line.startsWith('$ ')) {
    const [cmd, ...rest] = line.slice(2).split(' ');
    return [{ t: '$ ', c: '#5fd38d', w: 700 }, { t: cmd, c: pal.fn, w: 600 }, { t: rest.length ? ' ' + rest.join(' ') : '', c: pal.text }];
  }
  if (line.startsWith('data: ')) return [{ t: 'data: ', c: pal.dec, w: 600 }, ...hlJson(line.slice(6), pal)];
  if (/^\s*[{}\[\]"]/.test(line)) return hlJson(line, pal);
  return [{ t: line, c: pal.com }];
}
const Code: React.FC<{ toks: Tok[] }> = ({ toks }) => <>{toks.map((k, i) => <span key={i} style={{ color: k.c, fontWeight: k.w || 400 }}>{k.t}</span>)}</>;
const sliceToks = (toks: Tok[], n: number): Tok[] => { const o: Tok[] = []; let left = n; for (const k of toks) { if (left <= 0) break; o.push(left >= k.t.length ? k : { ...k, t: k.t.slice(0, left) }); left -= k.t.length; } return o; };

// typing with a human cadence (auto-indent, pauses at punctuation and line ends), never slower than ~13 chars/s
function schedule(text: string, t0: number, t1: number, seed: number) {
  const d: number[] = []; let sol = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') { d.push(text[i - 1] === ':' ? 8 : 4.5); sol = true; continue; }
    if (sol && ch === ' ') { d.push(0); continue; }
    sol = false;
    d.push((ch === ' ' ? 0.7 : /[(),.=:\[\]"]/.test(ch) ? 1.4 : 1) * (0.55 + rand(seed + i) * 0.9));
  }
  const tot = d.reduce((a, b) => a + b, 0) || 1;
  const span = Math.max(0.3, Math.min(t1 - t0, text.length / 13));
  const out: number[] = []; let acc = 0;
  for (const x of d) { acc += x; out.push(t0 + (acc / tot) * span); }
  return { at: out, end: t0 + span };
}

// ================================================================== WORLD (background layer, continuous across scenes)
const Card: React.FC<{ n: Node; glow: number; children: React.ReactNode; r?: number; bg?: string; border?: string }> = ({ n, glow, children, r = 30, bg = P.card, border }) => {
  const [c] = col(n.c);
  return <div style={{ width: n.w, height: n.h, borderRadius: r, background: bg, border: `3px solid ${border || (glow > 0 ? c : '#e3dac8')}`,
    boxShadow: `0 ${22}px ${48}px rgba(70,52,25,0.20), 0 3px 0 rgba(70,52,25,0.06)${glow > 0 ? `, 0 0 0 ${8 * glow}px ${c}33, 0 0 ${70 * glow}px ${c}66` : ''}`,
    position: 'relative', overflow: 'hidden' }}>{children}</div>;
};
// camera zoom for level of detail: labels too small to read on screen fade out instead of blurring into neighbours
const ZCtx = React.createContext(1);
const tagLod = (size: number, z: number) => Math.max(0, Math.min(1, (size * z - 8.5) / 2));
const Tag: React.FC<{ text: string; c: string; size?: number }> = ({ text, c, size = 17 }) => {
  const z = React.useContext(ZCtx);
  return <span style={{ fontFamily: F.code, fontSize: size, fontWeight: 700, letterSpacing: 2.5, color: c, textTransform: 'uppercase', opacity: tagLod(size, z) }}>{text}</span>;
};
const Squircle: React.FC<{ icon: string; size: number; c: string; bg: string }> = ({ icon, size, c, bg }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.28, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
    <Icon name={icon} size={size * 0.56} color={c} stroke={2} /></div>
);

const Phone: React.FC<{ n: Node; T: number; chat: any[]; z: number }> = ({ n, T, chat, z }) => {
  const msgs = chat.filter((m) => m.node === n.id && T >= m.t);
  // level of detail: chat text is only legible close up; far out the bubbles show skeleton lines instead of tiny text
  const lod = Math.max(0, Math.min(1, (z - 0.62) / 0.14));
  return (
    <div style={{ width: n.w, height: n.h, borderRadius: 64, background: '#16181f', padding: 16, boxShadow: '0 40px 80px rgba(60,40,20,0.35)' }}>
      <div style={{ width: '100%', height: '100%', borderRadius: 50, background: '#f7f4ee', overflow: 'hidden', position: 'relative' }}>
        <div style={{ height: 120, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 12, paddingBottom: 18, borderBottom: '2px solid #e6dfd2', background: '#fffdf8' }}>
          <div style={{ width: 16, height: 16, borderRadius: 4, background: P.host, transform: 'rotate(45deg)', marginRight: 6, marginBottom: 6 }} />
          <div style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 26, color: P.ink }}>{n.title || 'Trip Planner'}</div>
        </div>
        <div style={{ position: 'absolute', left: 18, right: 18, bottom: 26, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {msgs.map((m, i) => {
            const user = m.from === 'user';
            const typeN = user ? Math.floor((T - m.t) * 30) : m.text.length;
            const dots = !user && T - m.t < 0.9;
            const a = ease(ramp(T, m.t, 0.3));
            return <div key={i} style={{ alignSelf: user ? 'flex-end' : 'flex-start', maxWidth: '88%', padding: '14px 18px', borderRadius: 24,
              borderBottomRightRadius: user ? 6 : 24, borderBottomLeftRadius: user ? 24 : 6, background: user ? P.host : '#fff', color: user ? '#fff' : P.ink,
              border: user ? 'none' : '2px solid #e6dfd2', fontFamily: F.ui, fontSize: 31, lineHeight: 1.5, fontWeight: 500, opacity: a, transform: `translateY(${(1 - a) * 20}px)`, whiteSpace: 'pre-wrap', position: 'relative' }}>
              {dots ? <span style={{ letterSpacing: 6, fontWeight: 800 }}>{'•••'.slice(0, 1 + (Math.floor(T * 5) % 3))}</span> : <span style={{ opacity: lod }}>{m.text.slice(0, typeN)}</span>}
              {!dots && lod < 1 ? <div style={{ position: 'absolute', inset: '20px 18px', display: 'flex', flexDirection: 'column', gap: 18, opacity: 1 - lod }}>
                {Array.from({ length: Math.max(1, Math.round(m.text.slice(0, typeN).length / 19)) }).map((_, j, arr) => <div key={j} style={{ height: 12, borderRadius: 6, width: j === arr.length - 1 && arr.length > 1 ? '55%' : '100%', background: user ? 'rgba(255,255,255,0.55)' : '#d9d1c3' }} />)}
              </div> : null}
            </div>;
          })}
        </div>
      </div>
    </div>
  );
};

const NodeView: React.FC<{ n: Node; T: number; B: Built; z?: number }> = ({ n, T, B, z = 1 }) => {
  const { r, h } = win(B, n.id, T);
  if (r === undefined) return null;
  const pop = back(ramp(T, r, 0.55)); const fade = h !== undefined ? 1 - ramp(T, h, 0.5) : 1;
  if (fade <= 0) return null;
  const glow = B.focus.filter((f) => f.id === n.id).reduce((g, f) => Math.max(g, ramp(T, f.t0, 0.35) * (1 - ramp(T, f.t1, 0.4))), 0);
  const [c, cL] = col(n.c);
  const pulse = glow > 0 ? 1 + 0.025 * glow * (0.5 + 0.5 * Math.sin(T * 6)) : 1;
  const base: React.CSSProperties = { position: 'absolute', left: n.x - n.w / 2, top: n.y - n.h / 2, width: n.w, height: n.h, opacity: Math.min(1, ramp(T, r, 0.25)) * fade,
    transform: `scale(${(n.type === 'region' || n.type === 'fog' ? 1 : pop) * pulse})`, zIndex: n.zi ?? (n.type === 'region' ? 0 : 2) };
  let body: React.ReactNode = null;
  if (n.type === 'agent') {
    body = <Card n={n} glow={glow}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 14, background: c }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 26, height: '100%', padding: '0 34px 0 44px' }}>
        <Squircle icon={n.icon || 'bot'} size={118} c={c} bg={cL} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <Tag text={n.tag || 'agent'} c={c} size={22} />
          <div style={{ fontFamily: F.ui, fontWeight: 750, fontSize: 48, color: P.ink, letterSpacing: -0.5, lineHeight: 1.0 }}>{n.title}</div>
          {n.sub ? <div style={{ fontFamily: F.ui, fontSize: 28, color: P.muted, fontWeight: 500, lineHeight: 1.0 }}>{n.sub}</div> : null}
        </div>
      </div>
    </Card>;
  } else if (n.type === 'server') {
    const live = 0.5 + 0.5 * Math.sin(T * 3 + n.x);
    body = <Card n={n} glow={glow} r={26}>
      <div style={{ height: 52, background: cL, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 10 }}>
        <div style={{ width: 10, height: 10, borderRadius: 3, background: c, opacity: 0.5 + 0.5 * live }} />
        <Tag text={n.tag || 'mcp server'} c={c} size={21} /></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '16px 22px' }}>
        <Squircle icon={n.icon || 'server'} size={84} c={c} bg={cL} />
        <div style={{ fontFamily: F.ui, fontWeight: 750, fontSize: 40, color: P.ink, lineHeight: 1.1 }}>{n.title}</div>
      </div>
    </Card>;
  } else if (n.type === 'chip') {
    body = <div style={{ width: n.w, height: n.h, borderRadius: n.h / 2, background: glow > 0 ? c : cL, border: `2px solid ${c}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      boxShadow: glow > 0 ? `0 0 30px ${c}88` : '0 6px 14px rgba(70,52,25,0.12)' }}>
      {n.icon ? <Icon name={n.icon} size={22} color={glow > 0 ? '#fff' : c} /> : null}
      <span style={{ fontFamily: F.code, fontSize: 25, fontWeight: 800, color: glow > 0 ? '#fff' : c, letterSpacing: 0.5 }}>{n.title}</span></div>;
  } else if (n.type === 'region') {
    body = <div style={{ width: n.w, height: n.h, borderRadius: 48, border: `4px dashed ${c}${glow > 0 ? '' : 'aa'}`, background: `${cL}${glow > 0 ? 'cc' : '80'}`, position: 'relative',
      boxShadow: glow > 0 ? `0 0 0 10px ${c}22` : undefined }}>
      <div style={{ position: 'absolute', left: 36, top: 26, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 18, height: 18, borderRadius: 4, background: c, transform: 'rotate(45deg)' }} /><Tag text={n.title} c={c} size={32} /></div>
      {n.sub ? <div style={{ position: 'absolute', left: 36, top: 64, fontFamily: F.ui, fontSize: 24, color: P.muted }}>{n.sub}</div> : null}
    </div>;
  } else if (n.type === 'tile') {
    body = <Card n={n} glow={glow} r={22}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, height: '100%', padding: '0 18px' }}>
        <Squircle icon={n.icon} size={70} c={c} bg={cL} />
        <div style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 33, color: P.ink }}>{n.title}</div></div>
    </Card>;
  } else if (n.type === 'bar') {
    body = <div style={{ width: n.w, height: n.h, borderRadius: 40, background: `linear-gradient(180deg, ${c}, ${c}dd)`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      boxShadow: `0 30px 60px ${c}55` }}>
      <div style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontFamily: F.ui, fontWeight: 800, fontSize: 62, color: '#fff', letterSpacing: 8 }}>{n.title}</div></div>;
  } else if (n.type === 'label') {
    body = <div style={{ width: n.w, height: n.h, display: 'flex', alignItems: 'center', justifyContent: n.align || 'center', gap: 16, transform: n.rot ? `rotate(${n.rot}deg)` : undefined }}>
      {n.icon ? <Icon name={n.icon} size={n.size ? n.size * 0.9 : 48} color={c} /> : null}
      <span style={{ fontFamily: n.serif ? F.serif : F.code, fontSize: n.size || 54, fontWeight: n.serif ? 400 : 800, color: c, letterSpacing: n.serif ? 0 : 6, whiteSpace: 'nowrap' }}>{n.title}</span></div>;
  } else if (n.type === 'wall') {
    const crack = h !== undefined ? ramp(T, h, 0.6) : 0;
    const half = (top: boolean) => <div style={{ position: 'absolute', left: 0, width: n.w, height: n.h / 2, top: top ? 0 : n.h / 2, borderRadius: 10,
      background: `repeating-linear-gradient(0deg, #b9533f 0 44px, #e9dccb 44px 50px), #b9533f`, boxShadow: '0 20px 40px rgba(70,40,20,0.3)',
      transform: `translateY(${(top ? -1 : 1) * crack * 260}px) rotate(${(top ? -1 : 1) * crack * 8}deg)` }} />;
    body = <div style={{ position: 'relative', width: n.w, height: n.h, opacity: 1 - crack * 0.6 }}>{half(true)}{half(false)}</div>;
    base.opacity = Math.min(1, ramp(T, r, 0.25));
  } else if (n.type === 'fog') {
    body = <div style={{ width: n.w, height: n.h, borderRadius: 36, background: 'rgba(238,232,220,0.985)', border: `3px solid ${c}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14,
      backgroundImage: `repeating-linear-gradient(45deg, rgba(120,100,70,0.10) 0 10px, transparent 10px 24px)` }}>
      <Squircle icon="eye-off" size={96} c={c} bg={cL} />
      <Tag text={n.title || 'opaque to callers'} c={c} size={24} /></div>;
  } else if (n.type === 'phone') {
    body = <Phone n={n} T={T} chat={B.chat} z={z} />;
  } else if (n.type === 'doc') {
    body = <Card n={n} glow={glow} r={16}>
      <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: tagLod(19, z) }}><Icon name={n.icon || 'file-json'} size={30} color={c} /><span style={{ whiteSpace: 'nowrap' }}><Tag text={n.title} c={c} size={19} /></span></div>
        {[0.9, 0.7, 0.8, 0.55, 0.75].map((wf, i) => <div key={i} style={{ height: 10, width: `${wf * 100}%`, borderRadius: 5, background: i % 2 ? '#e7dfd0' : `${c}44` }} />)}
      </div>
    </Card>;
  }
  return <div style={base}>{body}</div>;
};

const Packet: React.FC<{ p: any; T: number; B: Built; z: number }> = ({ p, T, B, z }) => {
  const w = B.byId[p.wire]; if (!w) return null;
  const g = geom(w, B.byId); if (!g) return null;
  const u = (T - p.t) / p.dur; if (u < 0 || u > 1) return null;
  const s = inOut(u); const pos = p.dir === -1 ? 1 - s : s;
  const [c] = col(p.c || w.kind);
  const o = cl(u / 0.18) * cl((1 - u) / 0.18);
  const k = Math.min(2.8, Math.max(1, 0.9 / z)) * (p.small ? 0.8 : 1);
  const trail = [0.05, 0.1, 0.15].map((d) => g.pt(cl(p.dir === -1 ? pos + d : pos - d)));
  const [x, y] = g.pt(pos);
  return <>
    {trail.map(([tx, ty], i) => <div key={i} style={{ position: 'absolute', left: tx - 9 * k, top: ty - 9 * k, width: 18 * k, height: 18 * k, borderRadius: 6 * k, background: c, opacity: o * (0.45 - i * 0.13), zIndex: 1 }} />)}
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${k})`, zIndex: 1, opacity: o, display: 'flex', alignItems: 'center', gap: 8,
      padding: p.label ? '8px 16px 8px 10px' : 8, borderRadius: 14, background: c, boxShadow: `0 8px 20px ${c}66`, whiteSpace: 'nowrap' }}>
      <Icon name={p.icon || (p.dir === -1 ? 'corner-down-left' : 'send')} size={22} color="#fff" />
      {p.label ? <span style={{ fontFamily: F.code, fontSize: 22, fontWeight: 700, color: '#fff' }}>{p.label}</span> : null}
    </div>
  </>;
};

const Bubble: React.FC<{ b: any; T: number; B: Built; z: number }> = ({ b, T, B, z }) => {
  const n = B.byId[b.node]; if (!n) return null;
  if (T < b.t0 || T > b.t1 + 0.4) return null;
  const a = back(ramp(T, b.t0, 0.45)) * (1 - ramp(T, b.t1, 0.35));
  const [c] = col(b.c || n.c);
  const k = Math.min(2.4, Math.max(1, 0.95 / z));
  const typing = T - b.t0 < 0.55;
  const below = b.side === 'below';
  return <div style={{ position: 'absolute', left: n.x + (b.dx || 0), top: below ? n.y + n.h / 2 + 26 : n.y - n.h / 2 - 26, zIndex: 8,
    transform: `translate(-50%, ${below ? 0 : -100}%) scale(${a * k})`, transformOrigin: below ? '50% 0%' : '50% 100%' }}>
    <div style={{ position: 'relative', padding: '16px 24px', borderRadius: 26, background: '#fff', border: `3px solid ${c}`, boxShadow: '0 16px 34px rgba(70,52,25,0.22)',
      fontFamily: F.ui, fontWeight: 650, fontSize: 30, color: P.ink, whiteSpace: 'nowrap' }}>
      {typing ? <span style={{ letterSpacing: 6, color: c, fontWeight: 800 }}>{'•••'.slice(0, 1 + (Math.floor(T * 6) % 3))}</span> : b.text}
      <div style={{ position: 'absolute', left: '50%', [below ? 'top' : 'bottom']: -14, width: 24, height: 24, background: '#fff', borderRight: `3px solid ${c}`, borderBottom: `3px solid ${c}`,
        transform: `translateX(-50%) rotate(${below ? 225 : 45}deg)` } as any} />
    </div>
  </div>;
};

const World: React.FC<{ props: VideoProps }> = ({ props }) => {
  const f = useCurrentFrame(); const T = f / FPS;
  const B = useMemo(() => build(props), [props]);
  const cam = camera(B.keys, T);
  const wires = B.wires.map((w) => {
    const { r, h } = win(B, w.id, T); if (r === undefined) return null; const fade = h !== undefined ? 1 - ramp(T, h, 0.5) : 1; if (fade <= 0) return null;
    const g = geom(w, B.byId); if (!g) return null;
    const p = ease(ramp(T, r + (w.delay || 0), w.draw ?? 0.9));
    const [c] = col(w.kind === 'mess' ? 'ink' : w.kind);
    const hot = B.focus.some((x) => x.id === w.id && T >= x.t0 && T <= x.t1);
    const width = w.kind === 'a2a' ? 11 : w.kind === 'mess' ? 3.5 : 8;
    const stroke = w.kind === 'mess' ? (rand(w.n || 0) > 0.72 && Math.sin(T * 7 + (w.n || 0)) > 0.4 ? P.red : P.mess) : c;
    return <g key={w.id} opacity={fade}>
      {hot ? <path d={g.d} stroke={c} strokeOpacity={0.22} strokeWidth={width * 4} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 2`} /> : null}
      <path d={g.d} stroke={stroke} strokeWidth={width} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 2`} opacity={w.kind === 'mess' ? 0.75 : 1} />
      {w.kind !== 'mess' && p >= 1 ? <path d={g.d} stroke="#fff" strokeOpacity={0.85} strokeWidth={w.kind === 'a2a' ? 3 : 2.5} fill="none" strokeLinecap="round" pathLength={1}
        strokeDasharray="0.012 0.03" strokeDashoffset={-T * (w.kind === 'a2a' ? 0.05 : 0.07)} /> : null}
    </g>;
  });
  return (
    <AbsoluteFill style={{ background: P.paper, overflow: 'hidden' }}>
      {/* 2D camera only (fly, zoom, roll, drift): no 3D transform, so Chrome paints text and shapes as vectors at the
          final resolution every frame instead of resampling one big GPU texture (which blurred the map) */}
      <AbsoluteFill>
        <div style={{ position: 'absolute', left: CX, top: CY, width: 0, height: 0, transformOrigin: '0 0',
          transform: `rotate(${cam.roll}deg) scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)` }}>
          <ZCtx.Provider value={cam.z}>
          {/* the table: dotted drafting paper with a coarse grid */}
          <div style={{ position: 'absolute', left: -4600, top: -3000, width: 9800, height: 6800,
            backgroundImage: 'linear-gradient(rgba(150,130,100,0.16) 2px, transparent 2px), linear-gradient(90deg, rgba(150,130,100,0.16) 2px, transparent 2px), radial-gradient(circle, rgba(140,122,95,0.45) 2.6px, transparent 3.2px)',
            backgroundSize: '480px 480px, 480px 480px, 48px 48px', backgroundPosition: '0 0, 0 0, 24px 24px' }} />
          {B.nodes.filter((n) => n.type === 'region' || n.type === 'label').map((n) => <NodeView key={n.id} n={n} T={T} B={B} />)}
          <svg width={1} height={1} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', zIndex: 1 }}>{wires}</svg>
          {B.nodes.filter((n) => n.type !== 'region' && n.type !== 'label').map((n) => <NodeView key={n.id} n={n} T={T} B={B} z={cam.z} />)}
          {B.packets.filter((p) => T >= p.t && T <= p.t + p.dur).map((p, i) => <Packet key={i} p={p} T={T} B={B} z={cam.z} />)}
          {B.bubbles.map((b, i) => <Bubble key={i} b={b} T={T} B={B} z={cam.z} />)}
          </ZCtx.Provider>
        </div>
      </AbsoluteFill>
      {/* vignette + a paper wash behind the headline so it always reads */}
      <AbsoluteFill style={{ background: 'radial-gradient(130% 80% at 50% 45%, rgba(0,0,0,0) 55%, rgba(90,70,40,0.22) 100%)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 330, background: `linear-gradient(180deg, ${P.paper} 0%, ${P.paper} 76%, ${P.paper}00 100%)` }} />
    </AbsoluteFill>
  );
};

// ================================================================== PANELS (scene layer)
type Box = { x: number; y: number; w: number; h: number };
const BOX: Box = { x: 50, y: 330, w: 980, h: 1040 };
const Panel: React.FC<{ box: Box; t: number; t0: number; t1: number; children: React.ReactNode; dark?: boolean; title?: string; icon?: string; accent?: string; chrome?: boolean; side?: number }> = ({ box, t, t0, t1, children, dark, title, icon, accent = P.ink, chrome = true, side = 1 }) => {
  const a = ease(ramp(t, t0, 0.6)); const e = ease(ramp(t, t1, 0.45));
  if (t < t0 - 0.05 || e >= 1) return null;
  const fl = Math.sin(t * 0.9 + box.y) * 5;
  return <div style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, opacity: a * (1 - e),
    // 3D swing only while entering / leaving; at rest a plain 2D float, so the panel's text is painted crisp
    transform: a >= 1 && e <= 0 ? `translateY(${fl}px)` : `perspective(1800px) translateX(${side * ((1 - a) * 240 - e * 200)}px) translateY(${fl}px) rotateY(${side * ((1 - a) * -26 + e * 20)}deg) rotateX(${(1 - a) * 6}deg)`,
    transformOrigin: side > 0 ? '100% 50%' : '0% 50%' }}>
    <div style={{ width: '100%', height: '100%', borderRadius: 26, overflow: 'hidden', position: 'relative', background: dark ? '#14161d' : P.card,
      border: dark ? '1px solid #2a2e3a' : '2px solid #e2d8c5', boxShadow: dark ? '0 50px 100px rgba(30,20,10,0.45)' : '0 40px 90px rgba(70,52,25,0.28)' }}>
      {chrome ? <div style={{ height: 56, display: 'flex', alignItems: 'center', gap: 10, padding: '0 22px', background: dark ? '#1c1f28' : '#efe8da', borderBottom: dark ? '1px solid #2a2e3a' : '2px solid #e2d8c5' }}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => <div key={c} style={{ width: 15, height: 15, borderRadius: 8, background: c }} />)}
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginRight: 70, fontFamily: F.ui, fontSize: 22, fontWeight: 600, color: dark ? '#9aa3b5' : P.muted }}>
          {icon ? <Icon name={icon} size={22} color={accent} /> : null}{title}</div>
      </div> : null}
      <div style={{ position: 'absolute', top: chrome ? 56 : 0, left: 0, right: 0, bottom: 0 }}>{children}</div>
    </div>
  </div>;
};

const LHE = 37, FSE = 24;
// light code editor: code typed with a real cadence, highlighted lines, an optional "generated schema" panel underneath
const Editor: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const code: string = ins.code || ''; const lines = code.split('\n');
  // two ways to show code: typed live (ins.typed), or the file opens (lines cascade in) and one line is inserted on cue
  // (ins.insert = {line, cue}: the lines below slide down and the new line is typed with a real cadence)
  const insL = ins.insert ? ins.insert.line - 1 : -1;
  const insT = ins.insert ? cueT(sc, ins.insert.cue, 0.3) : 1e9;
  const insP = inOut(ramp(t, insT, 0.35));
  let shown: Tok[][] = []; let cur = { row: -1, col: 0 }; let typing = false;
  if (ins.typed) {
    const typeEnd = ins.type_until !== undefined ? cueT(sc, ins.type_until, 0.5) : t0 + 6;
    const sch = schedule(code, t0 + 0.5, typeEnd, 7);
    const n = sch.at.filter((x) => x <= t).length; typing = n < code.length;
    let left = n;
    lines.forEach((l, i) => { const take = Math.max(0, Math.min(l.length, left)); if (left >= 0) { shown.push(sliceToks(hlPy(l, LIGHT), take)); if (left <= l.length) cur = { row: i, col: take }; } left -= l.length + 1; });
  } else {
    shown = lines.map((l, i) => {
      if (i === insL) { const sch = schedule(l, insT + 0.35, insT + 0.35 + l.length / 15, 3); const n = sch.at.filter((x) => x <= t).length;
        if (t >= insT) { cur = { row: i, col: n }; typing = n < l.length; } return sliceToks(hlPy(l, LIGHT), n); }
      return hlPy(l, LIGHT);
    });
  }
  const rowY = (i: number) => (insL >= 0 && i > insL ? i - 1 + insP : i) * LHE;
  const rowA = (i: number) => ins.typed ? 1 : i === insL ? insP : ramp(t, t0 + 0.3 + i * 0.045, 0.25);
  const marks = (ins.marks || []).map((m: any) => ({ ...m, a: ramp(t, cueT(sc, m.cue, 0.5), 0.35) * (m.until ? 1 - ramp(t, cueT(sc, m.until, 1), 0.3) : 1) }));
  const box = { ...BOX, ...(ins.box || {}) };
  const schemaH = ins.schema ? 250 : 0;
  return <Panel box={box} t={t} t0={t0} t1={t1} title={ins.title} icon="file-code-2" accent={P.mcp}>
    <div style={{ position: 'absolute', left: 0, top: 0, right: 0, height: 50, display: 'flex', alignItems: 'flex-end', background: '#f6f1e7', borderBottom: '2px solid #e8dfcf' }}>
      <div style={{ height: 50, padding: '0 22px', display: 'flex', alignItems: 'center', gap: 10, background: P.card, borderRight: '2px solid #e8dfcf', fontFamily: F.ui, fontSize: 21, fontWeight: 600, color: P.ink }}>
        <Icon name="file-code-2" size={20} color={P.mcp} />{ins.file || 'server.py'}</div></div>
    <div style={{ position: 'absolute', top: 64, left: 0, right: 0, bottom: schemaH, fontFamily: F.code, fontSize: FSE }}>
      {marks.map((m: any, i: number) => {
        const [a0, a1] = Array.isArray(m.line) ? m.line : [m.line, m.line];
        const [c] = col(m.c || 'gold');
        return <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: rowY(a0 - 1) - 2, height: (a1 - a0 + 1) * LHE + 4, background: `${c}22`, borderLeft: `6px solid ${c}`, opacity: m.a }} />;
      })}
      {lines.map((_, i) => <div key={i} style={{ position: 'absolute', top: rowY(i), left: 0, width: 66, textAlign: 'right', color: '#b9b0a0', lineHeight: `${LHE}px`, fontSize: 20, opacity: rowA(i) }}>
        {insL >= 0 && i > insL && insP < 0.5 ? i : i + 1}</div>)}
      {shown.map((tk, i) => <div key={i} style={{ position: 'absolute', top: rowY(i), left: 92, whiteSpace: 'pre', lineHeight: `${LHE}px`, opacity: rowA(i) }}><Code toks={tk} />
        {i === cur.row && (typing || Math.floor(t * 2) % 2 === 0) ? <span style={{ display: 'inline-block', width: 3, height: 30, background: P.mcp, verticalAlign: 'middle', marginLeft: 1 }} /> : null}</div>)}
    </div>
    {ins.schema ? (() => {
      const sa = ease(ramp(t, cueT(sc, ins.schema.cue, 0.5), 0.5));
      return <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: schemaH, background: '#f6f1e7', borderTop: '2px solid #e2d8c5', opacity: sa, transform: `translateY(${(1 - sa) * 40}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 28px 8px' }}><Icon name="braces" size={24} color={P.mcp} /><Tag text={ins.schema.title} c={P.mcp} size={19} /></div>
        {ins.schema.lines.map((l: any, i: number) => {
          const la = ramp(t, cueT(sc, l.cue, 0.5), 0.35); const [c] = col(l.c || 'gold');
          return <div key={i} style={{ margin: '0 22px', padding: '3px 12px', fontFamily: F.code, fontSize: 22.5, lineHeight: '36px', whiteSpace: 'pre', borderRadius: 8,
            background: la > 0 ? `${c}${Math.round(la * 34).toString(16).padStart(2, '0')}` : 'transparent', borderLeft: `5px solid ${la > 0 ? c : 'transparent'}` }}><Code toks={hlJson(l.text, LIGHT)} /></div>;
        })}
      </div>;
    })() : null}
  </Panel>;
};

// dark terminal: a command typed, then its output streams in; lines can be highlighted on cue
const LHT = 36;
const TermPanel: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) };
  const rows: React.ReactNode[] = []; let tt = t0 + 0.45;
  const fs = ins.fs || 22;
  (ins.lines as string[]).forEach((l, i) => {
    if (l.startsWith('!wait ')) { const c = l.slice(6); tt = Math.max(tt, cueT(sc, isNaN(+c) ? c : +c, 0)); return; }
    if (l.startsWith('$ ')) {
      const typed = Math.floor((t - tt) * 30); const done = typed >= l.length;
      if (t >= tt) rows.push(<div key={i} style={{ whiteSpace: 'pre' }}><Code toks={sliceToks(hlShell(l, DARK), Math.max(2, typed))} />{!done ? <span style={{ display: 'inline-block', width: 12, height: 26, background: '#e3e7ef', verticalAlign: 'middle' }} /> : null}</div>);
      tt += l.length / 30 + 0.45; return;
    }
    const lt = tt; tt += ins.rate ?? 0.07;
    if (t < lt) return;
    const hl = (ins.lit || []).find((h: any) => h.lines.includes(i));
    const ha = hl ? ramp(t, cueT(sc, hl.cue, 0.5), 0.3) : 0;
    const [c] = col(hl?.c || 'gold');
    rows.push(<div key={i} style={{ whiteSpace: 'pre', margin: '0 -14px', padding: '0 14px', background: ha > 0 ? `${c}${Math.round(ha * 60).toString(16).padStart(2, '0')}` : 'transparent', borderLeft: `5px solid ${ha > 0 ? c : 'transparent'}` }}><Code toks={hlShell(l, DARK)} /></div>);
  });
  const vis = Math.floor((box.h - 56 - 40) / LHT);
  const off = Math.max(0, rows.length - vis);
  return <Panel box={box} t={t} t0={t0} t1={t1} dark title={ins.title || 'zsh'} icon="terminal" accent="#7fdbca" side={ins.side ?? 1}>
    <div style={{ position: 'absolute', inset: '20px 28px', fontFamily: F.code, fontSize: fs, lineHeight: `${LHT}px`, color: DARK.text, overflow: 'hidden' }}>
      <div style={{ transform: `translateY(${-off * LHT}px)` }}>{rows}</div></div>
  </Panel>;
};

// wire messages: request / response cards, typed line by line; "struck" chips for what the spec removed
const Rpc: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) };
  return <Panel box={box} t={t} t0={t0} t1={t1} chrome={false}>
    <div style={{ position: 'absolute', inset: 0, padding: 28, display: 'flex', flexDirection: 'column', gap: 20, background: '#fbf8f2' }}>
      {ins.strikes ? <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>{ins.strikes.map((s: any, i: number) => {
        const a = ramp(t, cueT(sc, s.cue, 0.2), 0.3); const k = ramp(t, cueT(sc, s.cue, 0.2) + 0.35, 0.4);
        return <div key={i} style={{ position: 'relative', padding: '10px 18px', borderRadius: 14, background: '#f8dcd8', border: `2px solid ${P.red}`, opacity: a, transform: `scale(${0.8 + 0.2 * back(a)})`,
          fontFamily: F.code, fontSize: 23, fontWeight: 700, color: P.red, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Icon name="x" size={22} color={P.red} />{s.text}
          <div style={{ position: 'absolute', left: 46, right: 14, top: '50%', height: 3, background: P.red, transform: `scaleX(${k})`, transformOrigin: '0 50%' }} /></div>;
      })}</div> : null}
      {(ins.msgs || []).map((m: any, i: number) => {
        const mt = cueT(sc, m.cue, 0.1 + i * 0.4); const a = ease(ramp(t, mt, 0.45));
        if (t < mt - 0.05) return null;
        const req = m.dir !== 'res'; const [c, cL] = col(m.c || (req ? 'mcp' : 'green'));
        const nShow = Math.floor((t - mt - 0.25) / (m.rate ?? 0.085)) + 1;
        return <div key={i} style={{ borderRadius: 20, border: `2px solid ${c}55`, background: P.card, overflow: 'hidden', opacity: a, transform: `translateY(${(1 - a) * 30}px)`, boxShadow: '0 14px 30px rgba(70,52,25,0.12)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', background: cL }}>
            <Icon name={req ? 'arrow-up-right' : 'arrow-down-left'} size={24} color={c} />
            <Tag text={m.head} c={c} size={19} />
            {m.meta ? <span style={{ marginLeft: 'auto', fontFamily: F.code, fontSize: 19, color: P.muted }}>{m.meta}</span> : null}
          </div>
          <div style={{ padding: '14px 22px', fontFamily: F.code, fontSize: m.fs || 22, lineHeight: `${(m.fs || 22) * 1.55}px` }}>
            {(m.lines as string[]).slice(0, Math.max(0, nShow)).map((l, j) => {
              const hl = (m.lit || []).find((h: any) => h.lines.includes(j));
              const ha = hl ? ramp(t, cueT(sc, hl.cue, 0.5), 0.3) : 0; const [hc] = col(hl?.c || 'gold');
              return <div key={j} style={{ whiteSpace: 'pre', margin: '0 -12px', padding: '0 12px', borderRadius: 6, background: ha > 0 ? `${hc}${Math.round(ha * 40).toString(16).padStart(2, '0')}` : 'transparent', borderLeft: `5px solid ${ha > 0 ? hc : 'transparent'}` }}><Code toks={hlJson(l, LIGHT)} /></div>;
            })}
          </div>
        </div>;
      })}
    </div>
  </Panel>;
};

// A2A task lifecycle: a token travels between state pills; input-required loops back to working
const States: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) };
  const S: Record<string, { x: number; y: number; c: string; icon: string }> = {
    SUBMITTED: { x: 230, y: 150, c: 'ink', icon: 'inbox' }, WORKING: { x: 700, y: 150, c: 'mcp', icon: 'loader' },
    INPUT_REQUIRED: { x: 700, y: 420, c: 'gold', icon: 'message-circle-question' }, COMPLETED: { x: 230, y: 420, c: 'green', icon: 'check' },
  };
  const path: { s: string; t: number }[] = (ins.path || []).map((p: any) => ({ s: p.s, t: cueT(sc, p.cue, 0.5) }));
  let cur = -1; path.forEach((p, i) => { if (t >= p.t) cur = i; });
  const visited = new Set(path.filter((p) => t >= p.t).map((p) => p.s));
  // token position: eased move from the previous state to the current one
  let tok: number[] | null = null;
  if (cur >= 0) {
    const A = S[path[Math.max(0, cur - 1)].s], Bs = S[path[cur].s]; const m = inOut(ramp(t, path[cur].t, 0.6));
    tok = [lerp(A.x, Bs.x, m), lerp(A.y, Bs.y, m)];
  }
  const arrow = (a: string, b: string, bend = 0, k = 0) => {
    const A = S[a], Bs = S[b]; const mx = (A.x + Bs.x) / 2 + bend, my = (A.y + Bs.y) / 2 + (A.y === Bs.y ? -bend : 0);
    return <path key={k} d={`M${A.x},${A.y} Q${A.y === Bs.y ? (A.x + Bs.x) / 2 : mx},${my} ${Bs.x},${Bs.y}`} stroke="#c9bea9" strokeWidth={5} fill="none" strokeDasharray="12 10" strokeDashoffset={-t * 30} />;
  };
  return <Panel box={box} t={t} t0={t0} t1={t1} title={ins.title || 'task t-81 · context ctx-42'} icon="list-checks" accent={P.a2a}>
    <div style={{ position: 'absolute', inset: 0, background: '#fbf8f2' }}>
      <svg width={box.w} height={box.h - 56} style={{ position: 'absolute', left: 0, top: 0 }}>
        {arrow('SUBMITTED', 'WORKING', 0, 1)}{arrow('WORKING', 'INPUT_REQUIRED', 70, 2)}{arrow('INPUT_REQUIRED', 'WORKING', -70, 3)}{arrow('INPUT_REQUIRED', 'COMPLETED', 0, 4)}
      </svg>
      {Object.entries(S).map(([name, s]) => {
        const [c, cL] = col(s.c); const on = cur >= 0 && path[cur].s === name; const seen = visited.has(name);
        return <div key={name} style={{ position: 'absolute', left: s.x, top: s.y, transform: `translate(-50%,-50%) scale(${on ? 1.08 + 0.02 * Math.sin(t * 8) : 1})`, padding: '18px 26px', borderRadius: 22,
          background: on ? c : seen ? cL : P.card, border: `3px solid ${seen || on ? c : '#ddd2bf'}`, display: 'flex', alignItems: 'center', gap: 12, boxShadow: on ? `0 0 40px ${c}88` : '0 10px 24px rgba(70,52,25,0.12)' }}>
          <Icon name={s.icon} size={30} color={on ? '#fff' : c} />
          <span style={{ fontFamily: F.code, fontWeight: 800, fontSize: 25, color: on ? '#fff' : seen ? c : P.muted }}>{name}</span></div>;
      })}
      {tok ? <div style={{ position: 'absolute', left: tok[0] - 14, top: tok[1] - 74, width: 28, height: 28, borderRadius: 8, background: P.a2a, boxShadow: `0 0 24px ${P.a2a}`, transform: 'rotate(45deg)' }} /> : null}
      <div style={{ position: 'absolute', left: 40, right: 40, top: 560, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Tag text="also: interrupted · terminal" c={P.muted} size={18} />
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>{['AUTH_REQUIRED', 'FAILED', 'CANCELED', 'REJECTED'].map((s) =>
          <div key={s} style={{ padding: '10px 16px', borderRadius: 14, border: '2px dashed #cdbfa8', fontFamily: F.code, fontSize: 21, fontWeight: 700, color: P.muted }}>{s}</div>)}</div>
        <div style={{ fontFamily: F.code, fontSize: 21, color: P.muted, marginTop: 8 }}>{`state: "TASK_STATE_${cur >= 0 ? path[cur].s : 'SUBMITTED'}"`}</div>
      </div>
    </div>
  </Panel>;
};

// comparison table: rows slide in on their cues
const Table: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) };
  const cols: any[] = ins.cols; const widths = ins.widths || [0.26, 0.37, 0.37];
  return <Panel box={box} t={t} t0={t0} t1={t1} chrome={false}>
    <div style={{ position: 'absolute', inset: 0, background: '#fbf8f2', padding: '26px 26px' }}>
      <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>{cols.map((c: any, i: number) => {
        const [cc, cL] = col(c.c);
        return <div key={i} style={{ width: `${widths[i] * 100}%`, padding: '16px 18px', borderRadius: 18, background: i ? cL : 'transparent', display: 'flex', alignItems: 'center', gap: 12 }}>
          {c.icon ? <Icon name={c.icon} size={32} color={cc} /> : null}<span style={{ fontFamily: F.ui, fontSize: 36, fontWeight: 800, color: cc }}>{c.title}</span></div>;
      })}</div>
      {(ins.rows || []).map((r: any, i: number) => {
        const a = ease(ramp(t, cueT(sc, r.cue, 0.15 + i * 0.12), 0.45));
        return <div key={i} style={{ display: 'flex', gap: 12, padding: '16px 0', borderTop: '2px solid #e6dccb', opacity: a, transform: `translateX(${(1 - a) * 60}px)` }}>
          {r.cells.map((c: string, j: number) => <div key={j} style={{ width: `${widths[j] * 100}%`, padding: '0 18px', fontFamily: j ? F.ui : F.code, fontSize: j ? 28 : 21, fontWeight: j ? 600 : 700,
            color: j ? P.ink : P.muted, lineHeight: 1.25, letterSpacing: j ? 0 : 1.5, textTransform: j ? 'none' : 'uppercase' }}>{c}</div>)}
        </div>;
      })}
    </div>
  </Panel>;
};

// list of points (icon, title, line) revealed on cue
const List: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) };
  return <Panel box={box} t={t} t0={t0} t1={t1} chrome={false} side={ins.side ?? 1}>
    <div style={{ position: 'absolute', inset: 0, background: '#fbf8f2', padding: '30px 30px', display: 'flex', flexDirection: 'column', gap: 18, justifyContent: ins.center ? 'center' : 'flex-start' }}>
      {ins.title ? <Tag text={ins.title} c={col(ins.c)[0]} size={21} /> : null}
      {(ins.items || []).map((it: any, i: number) => {
        const a = ease(ramp(t, cueT(sc, it.cue, 0.1 + i * 0.2), 0.45)); const [c, cL] = col(it.c || ins.c);
        const on = it.cue ? (() => { const nx = (ins.items[i + 1] || {}).cue; const e = nx ? cueT(sc, nx, 1) : 1e9; return t >= cueT(sc, it.cue, 0) && t < e; })() : false;
        return <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '20px 24px', borderRadius: 22, background: P.card, border: `3px solid ${on ? c : '#e6dccb'}`,
          opacity: a, transform: `translateY(${(1 - a) * 40}px) scale(${on ? 1.02 : 1})`, boxShadow: on ? `0 16px 36px ${c}33` : '0 8px 20px rgba(70,52,25,0.08)' }}>
          <Squircle icon={it.icon} size={84} c={c} bg={cL} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            <div style={{ fontFamily: F.ui, fontWeight: 750, fontSize: it.big ? 40 : 34, color: P.ink, lineHeight: 1.1 }}>{it.title}</div>
            {it.sub ? <div style={{ fontFamily: it.mono ? F.code : F.ui, fontSize: it.mono ? 22 : 25, color: P.muted, fontWeight: 500, lineHeight: 1.25 }}>{it.sub}</div> : null}
          </div>
          {it.tag ? <div style={{ marginLeft: 'auto', flexShrink: 0 }}><Tag text={it.tag} c={c} size={17} /></div> : null}
        </div>;
      })}
    </div>
  </Panel>;
};

// timeline: a line draws left to right, milestones pop on their cues
const Timeline: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) }; const items = ins.items || [];
  const last = items.length ? cueT(sc, items[items.length - 1].cue, 0.8) : t0 + 3;
  const lp = ease(ramp(t, t0 + 0.3, Math.max(0.6, last - t0)));
  return <Panel box={box} t={t} t0={t0} t1={t1} chrome={false}>
    <div style={{ position: 'absolute', inset: 0, background: '#fbf8f2' }}>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 104, height: 8, borderRadius: 4, background: '#e6dccb' }} />
      <div style={{ position: 'absolute', left: 60, top: 104, height: 8, borderRadius: 4, width: (box.w - 120) * lp, background: P.a2a }} />
      {items.map((it: any, i: number) => {
        const a = back(ramp(t, cueT(sc, it.cue, 0.2 + i * 0.25), 0.5)); const x = 60 + (box.w - 120) * (items.length === 1 ? 0.5 : i / (items.length - 1));
        const [c, cL] = col(it.c || 'a2a');
        return <div key={i} style={{ position: 'absolute', left: x, top: 108, transform: `translate(-50%,-50%) scale(${a})` }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: c, transform: 'rotate(45deg)', boxShadow: `0 0 24px ${c}88` }} />
          <div style={{ position: 'absolute', left: '50%', top: 60, transform: `translateX(${i === 0 ? -12 : i === items.length - 1 ? -88 : -50}%)`, width: 280, textAlign: i === 0 ? 'left' : i === items.length - 1 ? 'right' : 'center' }}>
            <div style={{ fontFamily: F.code, fontSize: 24, fontWeight: 800, color: c }}>{it.date}</div>
            <div style={{ marginTop: 8, padding: '10px 14px', borderRadius: 14, background: cL, fontFamily: F.ui, fontSize: 25, fontWeight: 650, color: P.ink, lineHeight: 1.2, display: 'inline-block' }}>{it.text}</div>
          </div>
        </div>;
      })}
    </div>
  </Panel>;
};

// big statement: segments appear on cues (e.g. "5 × 10" ... "= 50"); a segment can be struck out later
const Big: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) };
  return <Panel box={box} t={t} t0={t0} t1={t1} chrome={false}>
    <div style={{ position: 'absolute', inset: 0, background: '#fbf8f2', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      {ins.kicker ? <Tag text={ins.kicker} c={P.muted} size={21} /> : null}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 22 }}>{(ins.segs || []).map((s: any, i: number) => {
        const a = back(ramp(t, cueT(sc, s.cue, 0.1 + i * 0.2), 0.45)); const k = s.strike ? ramp(t, cueT(sc, s.strike, 1), 0.4) : 0;
        return <span key={i} style={{ position: 'relative', display: 'inline-block', fontFamily: F.ui, fontWeight: 850, fontSize: s.size || 110, color: col(s.c)[0], opacity: Math.min(1, a) * (1 - 0.6 * k), transform: `scale(${a})`, letterSpacing: -3 }}>
          {s.text}<div style={{ position: 'absolute', left: -6, right: -6, top: '52%', height: 10, borderRadius: 5, background: P.red, transform: `scaleX(${k})`, transformOrigin: '0 50%' }} /></span>;
      })}</div>
      {ins.sub ? <div style={{ fontFamily: F.ui, fontSize: 30, color: P.muted, fontWeight: 600, opacity: ramp(t, cueT(sc, ins.sub_cue, 0.5), 0.4) }}>{ins.sub}</div> : null}
    </div>
  </Panel>;
};

// the Agent Card as a physical business card
const AgentCard: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) };
  return <Panel box={box} t={t} t0={t0} t1={t1} chrome={false} side={-1}>
    <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(135deg, #fffdf8 0%, #fbeee6 100%)`, padding: '30px 36px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 16, background: P.a2a }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <Squircle icon={ins.icon || 'concierge-bell'} size={92} c={P.a2a} bg={P.a2aL} />
        <div><Tag text="agent card · a2a 1.0" c={P.a2a} size={18} />
          <div style={{ fontFamily: F.ui, fontWeight: 800, fontSize: 40, color: P.ink }}>{ins.name}</div>
          <div style={{ fontFamily: F.code, fontSize: 21, color: P.muted }}>{ins.url}</div></div>
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>{(ins.skills || []).map((s: string) =>
        <div key={s} style={{ padding: '10px 18px', borderRadius: 14, background: P.a2aL, fontFamily: F.ui, fontWeight: 650, fontSize: 25, color: P.a2a }}>{s}</div>)}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: F.code, fontSize: 21, color: P.ink2 }}><Icon name="key-round" size={26} color={P.gold} />{ins.auth}</div>
    </div>
  </Panel>;
};

// two big "rule" cards side by side
const Duo: React.FC<{ sc: Scene; ins: any; t: number }> = ({ sc, ins, t }) => {
  const t0 = at(sc, ins, 0), t1 = ins.until !== undefined ? cueT(sc, ins.until, 1) : sc.dur + 1;
  const box = { ...BOX, ...(ins.box || {}) };
  return <Panel box={box} t={t} t0={t0} t1={t1} chrome={false}>
    <div style={{ position: 'absolute', inset: 0, background: '#fbf8f2', padding: 26, display: 'flex', flexDirection: 'column', gap: 22 }}>
      {(ins.items || []).map((it: any, i: number) => {
        const a = ease(ramp(t, cueT(sc, it.cue, 0.1 + i * 0.4), 0.5)); const [c, cL] = col(it.c);
        return <div key={i} style={{ flex: 1, borderRadius: 26, background: cL, border: `4px solid ${c}`, display: 'flex', alignItems: 'center', gap: 26, padding: '0 34px', opacity: a, transform: `translateX(${(i ? 1 : -1) * (1 - a) * 120}px)` }}>
          <Squircle icon={it.icon} size={120} c={c} bg="#ffffff" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontFamily: F.serif, fontSize: 70, color: P.ink, lineHeight: 1, fontStyle: 'italic' }}>{it.title}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Icon name="arrow-right" size={34} color={c} />
              <span style={{ fontFamily: F.ui, fontWeight: 800, fontSize: 40, color: c }}>{it.sub}</span></div>
          </div>
        </div>;
      })}
    </div>
  </Panel>;
};

const INSETS: Record<string, React.FC<{ sc: Scene; ins: any; t: number }>> = { editor: Editor, terminal: TermPanel, rpc: Rpc, states: States, table: Table, list: List, timeline: Timeline, big: Big, card: AgentCard, duo: Duo };

// ------------------------------------------------------------------ scene: chapter tag + editorial headline + panels
const CH: Record<string, [string, string]> = { mcp: ['MCP', P.mcp], a2a: ['A2A', P.a2a], both: ['MCP + A2A', P.host], intro: ['MCP + A2A', P.ink] };
const Scene_: React.FC<SceneProps> = ({ scene, index }) => {
  const f = useCurrentFrame();
  const lead = index > 0 ? 0.32 : 0;
  const t = f / FPS - lead;
  const pm: any = (scene as any).pm || {};
  const [chName, chCol] = CH[pm.ch || 'intro'] || CH.intro;
  const a = ease(cl((f - 2) / 14));
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 62, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, opacity: a }}>
          <div style={{ width: 14, height: 14, borderRadius: 4, background: chCol, transform: 'rotate(45deg)' }} />
          <Tag text={`${String(index + 1).padStart(2, '0')} · ${pm.kicker || chName}`} c={chCol} size={23} />
        </div>
        <Headline text={scene.headline} style={{ fontFamily: F.serif, fontSize: 92, color: P.ink, lineHeight: 1.0, letterSpacing: -0.5, opacity: a, transform: `translateY(${(1 - a) * 18}px)` }}
          keyStyle={{ color: chCol, fontStyle: 'italic' }} />
      </div>
      {(pm.insets || []).map((ins: any, i: number) => { const C = INSETS[ins.kind]; return C ? <C key={i} sc={scene} ins={ins} t={t} /> : null; })}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ wire inspector (under the captions)
const Inspector: React.FC<{ props: VideoProps }> = ({ props }) => {
  const f = useCurrentFrame(); const T = f / FPS;
  const B = useMemo(() => build(props), [props]);
  const seen = B.log.filter((l) => l.t <= T);
  const rows = seen.slice(-4);
  const nM = seen.filter((l) => l.p === 'MCP').length, nA = seen.filter((l) => l.p === 'A2A').length;
  const newest = rows.length ? rows[rows.length - 1] : null;
  const slide = newest ? 1 - ease(ramp(T, newest.t, 0.3)) : 0;
  const fmt = (x: number) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${(x % 60).toFixed(2).padStart(5, '0')}`;
  const appear = ease(ramp(T, 0.2, 0.6));
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 1622, height: 220, borderRadius: 26, background: '#171a22', border: '1px solid #2b3040', overflow: 'hidden',
      boxShadow: '0 -10px 40px rgba(60,40,20,0.18)', opacity: appear }}>
      <div style={{ height: 46, display: 'flex', alignItems: 'center', gap: 14, padding: '0 22px', borderBottom: '1px solid #2b3040' }}>
        <div style={{ width: 12, height: 12, borderRadius: 3, background: '#ff5a4f', opacity: 0.5 + 0.5 * Math.sin(T * 5) }} />
        <span style={{ fontFamily: F.code, fontSize: 19, fontWeight: 700, color: '#c3cad8', letterSpacing: 3 }}>WIRE INSPECTOR</span>
        <span style={{ marginLeft: 'auto', fontFamily: F.code, fontSize: 19, fontWeight: 700, color: '#3fd0bf' }}>MCP {nM}</span>
        <span style={{ fontFamily: F.code, fontSize: 19, fontWeight: 700, color: '#ff8a72' }}>A2A {nA}</span>
      </div>
      <div style={{ position: 'absolute', left: 22, right: 22, top: 52, bottom: 8, overflow: 'hidden' }}>
        <div style={{ transform: `translateY(${slide * 40}px)` }}>
          {rows.length === 0 ? <div style={{ fontFamily: F.code, fontSize: 22, color: '#6b7385', lineHeight: '40px' }}>listening · 0 messages</div> : null}
          {rows.map((l, i) => {
            const isNew = i === rows.length - 1;
            const pc = l.p === 'A2A' ? '#ff8a72' : l.p === 'MCP' ? '#3fd0bf' : '#a9b1c2';
            return <div key={l.t + ':' + i} style={{ display: 'flex', alignItems: 'center', gap: 14, height: 40, fontFamily: F.code, fontSize: 21.5, whiteSpace: 'nowrap', opacity: isNew ? 1 : 0.55 + 0.15 * i,
              background: isNew ? 'rgba(255,255,255,0.05)' : 'transparent', borderRadius: 8, padding: '0 8px' }}>
              <span style={{ color: '#6b7385' }}>{fmt(l.t)}</span>
              <span style={{ color: pc, fontWeight: 800, width: 52 }}>{l.p}</span>
              <span style={{ color: l.d === '←' ? '#a5d6a7' : '#82aaff', fontWeight: 800 }}>{l.d}</span>
              <span style={{ color: '#e3e7ef', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.text}</span>
            </div>;
          })}
        </div>
      </div>
    </div>
  );
};

// chapter rail under the headline: where we are in the story (scene.pm.part = index into pm.parts of the first scene)
const Rail: React.FC<{ props: VideoProps }> = ({ props }) => {
  const f = useCurrentFrame(); const T = f / FPS;
  const sc0: any = props.scenes.find((s: any) => s.pm && s.pm.parts);
  const parts: string[] = sc0 ? sc0.pm.parts : [];
  if (!parts.length) return null;
  const cur: any = props.scenes.find((s) => T >= s.start - 0.2 && T < s.start + s.dur) || props.scenes[props.scenes.length - 1];
  const k = cur?.pm?.part ?? 0;
  const PC = [P.ink, P.red, P.mcp, P.a2a, P.host, P.gold];
  const a = ease(ramp(T, 0.3, 0.6));
  return <div style={{ position: 'absolute', left: 50, right: 50, top: 250, height: 50, display: 'flex', alignItems: 'center', gap: 8, opacity: a }}>
    {parts.map((p, i) => {
      const on = i === k, done = i < k; const c = PC[i % PC.length];
      return <React.Fragment key={p}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 12, background: on ? c : done ? `${c}1f` : 'rgba(255,253,248,0.7)',
          border: `2px solid ${on || done ? c : '#d8cdb9'}`, transform: `scale(${on ? 1.04 : 1})` }}>
          <span style={{ fontFamily: F.code, fontSize: 17, fontWeight: 800, letterSpacing: 1.5, color: on ? '#fff' : done ? c : P.muted, textTransform: 'uppercase' }}>{p}</span></div>
        {i < parts.length - 1 ? <div style={{ flex: 1, height: 3, borderRadius: 2, background: done ? c : '#d8cdb9' }} /> : null}
      </React.Fragment>;
    })}
  </div>;
};
const Overlay: React.FC<{ props: VideoProps }> = ({ props }) => <><Rail props={props} /><Inspector props={props} /></>;

export const protocolMap: StyleDef = {
  Scene: Scene_, Background: World, Overlay,
  captions: { variant: 'bold', y: 1545, key: '#ffb199', font: `'Inter Var', Inter, sans-serif`, bg: 'rgba(23,26,34,0.88)' },
};

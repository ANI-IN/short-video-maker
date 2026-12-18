// "Ink flow": the background is a real grid fluid simulation running on the GPU (fluidSim.ts), with the same steps
// the narration describes. The arrow grid overlay is a schematic.
import React, { useLayoutEffect, useRef } from 'react';
import { createFluid } from './fluidSim';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, ramp, lerp, pop, rnd, W, H, clamp01 } from '../engine';

const VORT = [[320, 620, 1, 190], [760, 900, -1, 230], [360, 1160, 1, 170], [820, 480, -1, 150]];
// schematic velocity field for the arrow-grid diagram only
const vel = (x: number, y: number, t: number): [number, number] => {
  let u = 0, v = 0;
  VORT.forEach(([cx, cy, s, r], i) => { const ox = cx + Math.sin(t * 0.21 + i * 2) * 90, oy = cy + Math.cos(t * 0.17 + i) * 90; const dx = x - ox, dy = y - oy; const g = s * 150 * Math.exp(-(dx * dx + dy * dy) / (2 * r * r)) / r; u += -dy * g; v += dx * g; });
  return [u, v];
};
const COL = ['#35e0d0', '#ff5fa2', '#ffc857', '#7c8cff'];
const Backdrop: StyleDef['Backdrop'] = ({ t }) => {
  useFonts(); const ref = useRef<HTMLCanvasElement>(null); const sim = useRef<((f: number) => void) | null>(null); const last = useRef(0);
  useLayoutEffect(() => {
    const f = Math.round(t * 30);
    if (!sim.current || f < last.current) sim.current = createFluid(ref.current!);
    last.current = f; sim.current(f);
  });
  return <div style={{ position: 'absolute', inset: 0, background: '#05070d' }}><canvas ref={ref} width={W} height={H} style={{ position: 'absolute' }} /></div>;
};
const Head: React.FC<{ t: number; k: string; children: string }> = ({ t, k, children }) => { const a = ramp(t, 0.1, 0.6); return <div style={{ position: 'absolute', left: 60, right: 60, top: 150, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 24}px)` }}>
  <div style={{ fontFamily: F.mono, fontSize: 30, letterSpacing: 8, color: '#35e0d0' }}>{k}</div><div style={{ fontFamily: F.ui, fontWeight: 800, fontSize: 70, lineHeight: 1.1, color: '#fff', marginTop: 16 }}>{children}</div></div>; };
const Over: React.FC<{ o: number; children: React.ReactNode }> = ({ o, children }) => <svg width={1080} height={1920} style={{ position: 'absolute', opacity: clamp01(o) }}>{children}</svg>;
const Tag: React.FC<{ k: number; y?: number; children: string }> = ({ k, y = 1370, children }) => k <= 0 ? null : <div style={{ position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', opacity: Math.min(1, k) }}><span style={{ fontFamily: F.mono, fontSize: 38, color: '#fff', background: 'rgba(5,7,13,.92)', border: '2px solid #35e0d0', borderRadius: 14, padding: '12px 28px' }}>{children}</span></div>;
const Dim: React.FC<{ o: number }> = ({ o }) => <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 1920, background: '#05070d', opacity: o }} />;
const Grid: React.FC<{ t: number; vec: number }> = ({ t, vec }) => <Over o={ramp(t, 0.2, 0.9)}>{Array.from({ length: 11 }, (_, i) => <line key={'v' + i} x1={110 + i * 86} x2={110 + i * 86} y1={430} y2={1290} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />)}{Array.from({ length: 11 }, (_, i) => <line key={'h' + i} y1={430 + i * 86} y2={430 + i * 86} x1={110} x2={970} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />)}
  {Array.from({ length: 100 }, (_, i) => { const x = 153 + (i % 10) * 86, y = 473 + Math.floor(i / 10) * 86; const [u, v] = vel(x, y, 8); const m = Math.hypot(u, v) || 1; const l = Math.min(34, m * 0.6) * vec; const a = Math.atan2(v, u);
    return l > 2 ? <g key={i} stroke="#fff" strokeWidth={5} fill="none"><line x1={x - Math.cos(a) * l} y1={y - Math.sin(a) * l} x2={x + Math.cos(a) * l} y2={y + Math.sin(a) * l} /><path d={`M ${x + Math.cos(a - 2.5) * 14 + Math.cos(a) * l} ${y + Math.sin(a - 2.5) * 14 + Math.sin(a) * l} L ${x + Math.cos(a) * l} ${y + Math.sin(a) * l} L ${x + Math.cos(a + 2.5) * 14 + Math.cos(a) * l} ${y + Math.sin(a + 2.5) * 14 + Math.sin(a) * l}`} /></g> : null; })}</Over>;

const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <Head t={t} k="SIMULATION">How computers make fluid</Head>,
  grid: ({ t, cue }) => <><Dim o={0.65} /><Grid t={t} vec={ramp(t, cue('velocity') - 0.3, cue('velocity') + 0.5)} /><Head t={t} k="STEP 0">Cut space into cells</Head><Tag k={pop(t, cue('velocity'))}>each cell: direction + speed</Tag></>,
  advect: ({ t, cue }) => <><Head t={t} k="STEP 1">Carry everything along</Head><Tag k={pop(t, cue('carries'))}>advection</Tag></>,
  forces: ({ t, cue }) => <><Head t={t} k="STEP 2">Push it</Head><Over o={1}>{([['gravity', 270, 560, 0, 1], ['heat', 540, 900, 0, -1], ['a push', 790, 700, -1, 0]] as const).map(([n, x, y, dx, dy]) => { const w = n === 'a push' ? 'finger' : n; const k = pop(t, cue(w)); if (k <= 0) return null; const L = 170; return <g key={n} opacity={clamp01(k)}><line x1={x} y1={y} x2={x + dx * L} y2={y + dy * L} stroke="#fff" strokeWidth={16} /><polygon points={`${x + dx * (L + 50)},${y + dy * (L + 50)} ${x + dx * L - dy * 34},${y + dy * L + dx * 34} ${x + dx * L + dy * 34},${y + dy * L - dx * 34}`} fill="#fff" /><text x={x} y={dy < 0 ? y + 60 : y - 30} textAnchor="middle" fontFamily={F.ui} fontWeight={800} fontSize={46} fill="#fff" stroke="#05070d" strokeWidth={10} paintOrder="stroke">{n}</text></g>; })}</Over></>,
  pressure: ({ t, cue }) => { const fix = ramp(t, cue('corrects'), cue('comes')); return <><Dim o={0.8} /><Head t={t} k="STEP 3">What goes in must come out</Head><Over o={ramp(t, 0.2, 0.7)}><rect x={340} y={660} width={400} height={400} fill="none" stroke="#fff" strokeWidth={6} />
    {([[140, 860, 1, 0, 1], [940, 860, -1, 0, 1], [540, 460, 0, 1, 1], [540, 1060, 0, 1, 0]] as const).map(([x, y, dx, dy, inward], i) => { const L = inward ? 160 : lerp(40, 160, fix) * 1; const l = i < 2 ? (i === 1 ? lerp(160, 40, fix) : 160) : L; const out = i === 3; const dir = out ? 1 : 1; return <g key={i} stroke={out ? '#ffc857' : '#35e0d0'} strokeWidth={18} fill={out ? '#ffc857' : '#35e0d0'}><line x1={x} y1={y} x2={x + dx * l * dir} y2={y + dy * l * dir} /><polygon points={`${x + dx * (l + 40)},${y + dy * (l + 40)} ${x + dx * l - dy * 30},${y + dy * l + dx * 30} ${x + dx * l + dy * 30},${y + dy * l - dx * 30}`} stroke="none" /></g>; })}
    <text x={540} y={880} textAnchor="middle" fontFamily={F.mono} fontSize={46} fill="#fff">{fix > 0.95 ? 'in = out' : 'in ≠ out'}</text></Over><Tag k={pop(t, cue('pressure'))}>pressure projection</Tag></>; },
  vortex: ({ t }) => <Head t={t} k="THE RESULT">Curls and swirls</Head>,
  repeat: ({ t, cue }) => <><Head t={t} k="THE LOOP">Again, many times a second</Head><Tag k={pop(t, cue('repeat'))}>carry → push → correct → repeat</Tag></>,
  takeaway: ({ t, cue }) => <><Head t={t} k="REMEMBER">Four ideas</Head>{['grid', 'carry', 'push', 'correct'].map((w, i) => <div key={w} style={{ position: 'absolute', left: 240, right: 240, top: 560 + i * 170, padding: '26px 0', textAlign: 'center', borderRadius: 24, background: 'rgba(5,7,13,.9)', border: `3px solid ${COL[i]}`, fontFamily: F.ui, fontWeight: 800, fontSize: 70, color: '#fff', textTransform: 'capitalize', opacity: clamp01(pop(t, cue(w))) }}>{w}</div>)}</>,
};
const def: StyleDef = { id: 'fluid-smoke', title: 'How computers simulate fluids', hook: { bg: 'rgba(5,7,13,0.72)', color: '#fff', accent: '#35e0d0', font: F.ui }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.ui, size: 56, color: '#fff', dim: '#6f7a96', accent: '#ffc857', y: 1540 } };
export default def;

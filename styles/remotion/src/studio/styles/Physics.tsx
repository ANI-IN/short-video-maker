// "Lab bench": balls fall into a real Monte Carlo experiment. Positions are seeded random numbers and the counts on
// screen are computed from them, so the estimate of pi shown is the true result of this run.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, Word, ramp, lerp, pop, rnd, clamp01, W, H } from '../engine';

const Q = { x: 140, y: 470, s: 800 }, N = 4000, IN = '#ff7a45', OUT = '#4bb3fd', INK = '#e8eef2';
const make = () => Array.from({ length: N }, (_, i) => { const x = rnd(i * 2 + 11), y = rnd(i * 2 + 12); return { x, y, in: x * x + y * y <= 1 }; });
const starts = (w: Word[]) => Object.fromEntries(w.filter((x, i) => !i || w[i - 1].chapter !== x.chapter).map((x) => [x.chapter, x.s]));
// how many balls have been dropped at absolute time t
const dropped = (t: number, w: Word[]) => { const s = starts(w); if (t < s.drop) return 0;
  if (t < s.count) return Math.floor(100 * ramp(t, s.drop + 0.3, s.count - 0.3, (k) => k * k));
  if (t < s.more + 3) return 100;
  return Math.floor(lerp(100, N, ramp(t, s.more + 3, s.name - 0.3, (k) => k * k))); };

const Backdrop: StyleDef['Backdrop'] = ({ t, words }) => {
  useFonts(); const ref = useRef<HTMLCanvasElement>(null); const pts = useMemo(make, []);
  useLayoutEffect(() => {
    const g = ref.current!.getContext('2d')!; g.clearRect(0, 0, W, H); const n = dropped(t, words);
    const r = n > 800 ? 3.6 : 9;
    for (let i = 0; i < n; i++) {
      const p = pts[i]; const fresh = dropped(t - 0.35, words) <= i && i < 100;
      const fall = fresh ? 1 - clamp01((n - i) / 8) : 0;
      g.fillStyle = p.in ? IN : OUT; g.beginPath(); g.arc(Q.x + p.x * Q.s, Q.y + Q.s - p.y * Q.s - fall * 300, r, 0, 7); g.fill();
    }
  });
  const s = starts(words); const n = dropped(t, words); const inside = useMemo(() => { const c = new Int32Array(N + 1); pts.forEach((p, i) => { c[i + 1] = c[i] + (p.in ? 1 : 0); }); return c; }, [pts]);
  const show = t >= s.count && t < s.uses;
  return <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 40%,#23323d,#10171d 75%)' }}>
    <svg width={W} height={H} style={{ position: 'absolute' }}><rect x={Q.x} y={Q.y} width={Q.s} height={Q.s} fill="#0b1116" stroke={INK} strokeWidth={6} />
      <path d={`M ${Q.x} ${Q.y} A ${Q.s} ${Q.s} 0 0 1 ${Q.x + Q.s} ${Q.y + Q.s}`} fill="none" stroke="#ffd166" strokeWidth={8} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(t, s.setup + 1, s.setup + 2.6)} /></svg>
    <canvas ref={ref} width={W} height={H} style={{ position: 'absolute' }} />
    {show && n > 0 && <div style={{ position: 'absolute', left: 0, right: 0, top: 1320, textAlign: 'center', fontFamily: F.mono, fontSize: 40, color: INK }}>
      <span style={{ color: IN }}>{inside[n]} inside</span> of {n}<div style={{ fontSize: 66, marginTop: 14, color: '#ffd166', opacity: t > s.math + 2 ? 1 : 0 }}>4 × {inside[n]}/{n} = {(4 * inside[n] / n).toFixed(3)}</div></div>}
  </div>;
};
const Head: React.FC<{ t: number; k: string; children: string }> = ({ t, k, children }) => <div style={{ position: 'absolute', left: 60, right: 60, top: 160, textAlign: 'center', opacity: ramp(t, 0.1, 0.6) }}>
  <div style={{ fontFamily: F.mono, fontSize: 28, letterSpacing: 8, color: '#ffd166' }}>{k}</div><div style={{ fontFamily: F.ui, fontWeight: 800, fontSize: 68, color: INK, marginTop: 14 }}>{children}</div></div>;
const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <Head t={t} k="EXPERIMENT">Pi from pure chance</Head>,
  setup: ({ t }) => <Head t={t} k="THE BOARD">A square and a curve</Head>,
  drop: ({ t }) => <Head t={t} k="THE DROP">Random positions</Head>,
  count: ({ t }) => <Head t={t} k="THE COUNT">Inside or outside?</Head>,
  math: ({ t, cue }) => <><Head t={t} k="THE TRICK">Area = π ÷ 4</Head><div style={{ position: 'absolute', left: 240, top: 950, fontFamily: F.serif, fontSize: 110, color: '#fff', textShadow: '0 4px 20px #000', opacity: clamp01(pop(t, cue('divided'))) }}>π / 4</div></>,
  more: ({ t }) => <Head t={t} k="MORE SAMPLES">Rough, then better</Head>,
  name: ({ t }) => <Head t={t} k="THE METHOD">Monte Carlo</Head>,
  uses: ({ t, cue }) => <><Head t={t} k="IN THE REAL WORLD">Who uses it</Head>{([['particle physics', 'scientists'], ['movie lighting', 'studios'], ['financial risk', 'banks']] as const).map(([n, w], i) => <div key={n} style={{ position: 'absolute', left: 220, right: 220, top: 620 + i * 200, padding: '36px 0', borderRadius: 26, background: 'rgba(11,17,22,.94)', border: '4px solid #ffd166', textAlign: 'center', fontFamily: F.ui, fontWeight: 800, fontSize: 60, color: INK, opacity: clamp01(pop(t, cue(w))) }}>{n}</div>)}</>,
  takeaway: ({ t, cue }) => <><Head t={t} k="REMEMBER">Sample and count</Head><div style={{ position: 'absolute', left: 150, right: 150, top: 760, padding: 50, borderRadius: 30, background: 'rgba(11,17,22,.94)', textAlign: 'center', fontFamily: F.ui, fontWeight: 800, fontSize: 72, lineHeight: 1.2, color: '#ffd166', opacity: clamp01(pop(t, cue('random'))) }}>many random samples → a good estimate</div></>,
};
const def: StyleDef = { id: 'physics-montecarlo', title: 'Estimating pi by chance', hook: { bg: 'rgba(16,23,29,0.95)', color: INK, accent: IN, font: F.ui }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.ui, size: 54, color: '#fff', dim: '#6d7f8c', accent: '#ffd166', y: 1540 } };
export default def;

// "Chalk maths": a single real function plotted on a dark board; the ball obeys actual gradient descent on it
// (positions are computed, not animated by hand). Manim-like language: axes, tangents, equations that build.
import React from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, ramp, lerp, pop, rnd, clamp01 } from '../engine';

const CY = '#58c4dd', YE = '#ffd866', RE = '#fc6255', GR = '#83c167', WH = '#ece6e2';
const L = (x: number) => 0.55 * (x - 1.2) ** 2 + 0.4;               // loss
const dL = (x: number) => 1.1 * (x - 1.2);                           // its slope
const O = { x: 110, y: 1230, sx: 160, sy: 135 };                      // x in [-1.2, 4], y in [0, 6]
const px = (x: number) => O.x + (x + 1.2) * O.sx, py = (y: number) => O.y - y * O.sy;
const path = (lr: number, x0: number, n: number) => { const a = [x0]; for (let i = 0; i < n; i++) a.push(a[i] - lr * dL(a[i])); return a; };
// position while walking the steps: s = how many steps have been taken (fractional)
const at = (p: number[], s: number) => { const i = Math.min(p.length - 2, Math.floor(s)); const k = clamp01(s - i); return lerp(p[i], p[i + 1], k * k * (3 - 2 * k)); };

const Axes: React.FC<{ k: number }> = ({ k }) => <g opacity={k}>
  <line x1={O.x} y1={O.y} x2={O.x + 860} y2={O.y} stroke={WH} strokeWidth={4} /><line x1={O.x} y1={O.y} x2={O.x} y2={O.y - 790} stroke={WH} strokeWidth={4} />
  <text x={O.x + 860} y={O.y + 52} textAnchor="end" fill={WH} fontFamily={F.serif} fontSize={36}>setting  w</text><text x={O.x + 16} y={O.y - 800} fill={WH} fontFamily={F.serif} fontSize={36}>loss  L(w)</text></g>;
const Curve: React.FC<{ k: number }> = ({ k }) => <path d={Array.from({ length: 101 }, (_, i) => { const x = -1.2 + i * 0.0515; return `${i ? 'L' : 'M'} ${px(x)} ${py(L(x))}`; }).join(' ')} fill="none" stroke={CY} strokeWidth={8} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} />;
const Ball: React.FC<{ x: number; c?: string }> = ({ x, c = YE }) => <circle cx={px(x)} cy={py(L(x))} r={22} fill={c} stroke="#0e1117" strokeWidth={5} />;
const Tangent: React.FC<{ x: number; k: number }> = ({ x, k }) => { const d = 0.75 * k; return k <= 0 ? null : <line x1={px(x - d)} y1={py(L(x) - dL(x) * d)} x2={px(x + d)} y2={py(L(x) + dL(x) * d)} stroke={RE} strokeWidth={7} strokeLinecap="round" />; };
const Head: React.FC<{ t: number; children: React.ReactNode; eq?: React.ReactNode; eqK?: number }> = ({ t, children, eq, eqK = 0 }) => <>
  <div style={{ position: 'absolute', left: 70, right: 70, top: 160, textAlign: 'center', fontFamily: F.serif, fontSize: 76, lineHeight: 1.15, color: WH, opacity: ramp(t, 0.1, 0.6) }}>{children}</div>
  {eq && <div style={{ position: 'absolute', left: 0, right: 0, top: 1320, textAlign: 'center', fontFamily: F.serif, fontStyle: 'italic', fontSize: 58, color: YE, opacity: Math.min(1, eqK) }}>{eq}</div>}</>;
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => <svg width={1080} height={1920} style={{ position: 'absolute' }}>{children}</svg>;
const X0 = -0.9, walk = path(0.38, X0, 12);

const scenes: StyleDef['scenes'] = {
  hook: ({ t, dur }: SceneProps) => <><Head t={t}>How does a machine learn?</Head><Svg><Axes k={ramp(t, 0, 0.5)} /><Curve k={ramp(t, 0, 1.2)} /><Ball x={at(walk, ramp(t, 1.2, dur - 0.2) * 7)} /></Svg></>,
  loss: ({ t, cue }) => { const w = 0.62 - 0.45 * ramp(t, cue('measures'), cue('loss')); const n = 0.3 + w * 4;
    return <><Head t={t} eq="loss = how wrong" eqK={pop(t, cue('loss'))}>One number for “wrong”</Head>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', fontFamily: F.mono, fontSize: 190, color: n > 1.6 ? RE : GR }}>{n.toFixed(2)}</div>
      <Svg><rect x={190} y={880} width={700} height={44} rx={22} fill="#20252f" /><rect x={190} y={880} width={700 * w} height={44} rx={22} fill={n > 1.6 ? RE : GR} />
        <text x={190} y={990} fill={WH} fontFamily={F.serif} fontSize={38}>good</text><text x={890} y={990} textAnchor="end" fill={WH} fontFamily={F.serif} fontSize={38}>bad</text></Svg></>; },
  curve: ({ t, cue }) => <><Head t={t}>Loss vs. one setting</Head><Svg><Axes k={1} /><Curve k={ramp(t, cue('plot'), cue('curve') + 0.3)} />
    <g opacity={Math.min(1, pop(t, cue('lowest')))}><line x1={px(1.2)} x2={px(1.2)} y1={py(0.4)} y2={O.y} stroke={GR} strokeWidth={5} strokeDasharray="14 10" /><circle cx={px(1.2)} cy={py(0.4)} r={22} fill={GR} /><text x={px(1.2)} y={py(0.4) - 56} textAnchor="middle" fill={GR} fontFamily={F.serif} fontSize={48}>best setting</text></g></Svg></>,
  slope: ({ t, cue }) => <><Head t={t} eq="slope = dL / dw" eqK={pop(t, cue('slope'))}>Feel the slope under you</Head><Svg><Axes k={1} /><Curve k={1} />
    <defs><radialGradient id="torch"><stop offset="0.55" stopColor="#0e1117" stopOpacity="0" /><stop offset="1" stopColor="#0e1117" stopOpacity="0.96" /></radialGradient></defs>
    <g opacity={ramp(t, cue('see'), cue('see') + 0.6)}><circle cx={px(X0)} cy={py(L(X0))} r={330} fill="url(#torch)" /><path fillRule="evenodd" fill="#0e1117" opacity={0.96} d={`M0 380H1080V1310H0Z M ${px(X0) - 328} ${py(L(X0))} a 328 328 0 1 0 656 0 a 328 328 0 1 0 -656 0Z`} /></g>
    <Tangent x={X0} k={ramp(t, cue('slope') - 0.2, cue('slope') + 0.6)} /><Ball x={X0} /></Svg></>,
  step: ({ t, cue, dur }) => { const s = ramp(t, cue('step'), dur - 0.3) * 6; const x = at(walk, s);
    return <><Head t={t} eq={<>w ← w − η · dL/dw</>} eqK={pop(t, cue('downhill'))}>Step downhill. Repeat.</Head><Svg><Axes k={1} /><Curve k={1} />
      {walk.slice(0, Math.floor(s) + 1).map((v, i) => <circle key={i} cx={px(v)} cy={py(L(v))} r={11} fill={YE} opacity={0.55} />)}<Tangent x={x} k={1} /><Ball x={x} />
      <text x={px(2.4)} y={py(4.6)} fill={WH} fontFamily={F.mono} fontSize={40}>step {Math.floor(s)}</text></Svg></>; },
  rate: ({ t, cue, dur }) => { const big = cue('big'); const small = t < big - 0.35; const p = small ? path(0.07, X0, 40) : path(1.74, X0, 12);
    const s = small ? ramp(t, cue('small') - 0.4, big - 0.4) * 6 : ramp(t, big, dur - 0.2) * 7; const x = at(p, s);
    return <><Head t={t} eq={small ? 'η too small: crawls' : 'η too big: overshoots'} eqK={pop(t, cue('small'))}>Learning rate = step size</Head><Svg><Axes k={1} /><Curve k={1} />
      {p.slice(0, Math.floor(s) + 1).map((v, i) => i > 0 && <line key={i} x1={px(p[i - 1])} y1={py(L(p[i - 1]))} x2={px(v)} y2={py(L(v))} stroke={small ? GR : RE} strokeWidth={4} opacity={0.6} />)}<Ball x={x} c={small ? GR : RE} /></Svg></>; },
  many: ({ t, cue, dur }) => { const k = ramp(t, cue('slope') - 0.3, dur - 0.2);
    return <><Head t={t} eq="billions of settings" eqK={pop(t, cue('billions'))}>Every setting moves</Head><Svg>
      {Array.from({ length: 156 }, (_, i) => { const cx = 140 + (i % 12) * 73, cy = 480 + Math.floor(i / 12) * 62; const a = rnd(i) * 6.28; const len = 26 * (1 - 0.75 * k);
        return <g key={i} opacity={ramp(t, 0.2 + rnd(i + 7), 0.8 + rnd(i + 7))}><line x1={cx - Math.cos(a) * len} y1={cy - Math.sin(a) * len} x2={cx + Math.cos(a) * len} y2={cy + Math.sin(a) * len} stroke={k > 0.6 + rnd(i + 3) * 0.3 ? GR : CY} strokeWidth={7} strokeLinecap="round" /><circle cx={cx + Math.cos(a) * len} cy={cy + Math.sin(a) * len} r={7} fill={YE} /></g>; })}</Svg></>; },
  takeaway: ({ t, cue, dur }) => <><Head t={t}>Gradient descent</Head><Svg><Axes k={1} /><Curve k={1} /><Ball x={at(walk, ramp(t, 0.3, dur - 0.6) * 9)} c={GR} /></Svg>
    {[['1  measure the error', 'measure'], ['2  find the slope', 'find'], ['3  take a step', 'take']].map(([s, w], i) => <div key={s} style={{ position: 'absolute', left: 330, top: 380 + i * 88, fontFamily: F.serif, fontSize: 56, color: i === 2 ? GR : YE, opacity: Math.min(1, pop(t, cue(w))) }}>{s}</div>)}</>,
};
const Backdrop: StyleDef['Backdrop'] = () => { useFonts(); return <div style={{ position: 'absolute', inset: 0, background: '#0e1117' }}>
  <svg width={1080} height={1920} opacity={0.12}>{Array.from({ length: 14 }, (_, i) => <line key={'v' + i} x1={30 + i * 80} x2={30 + i * 80} y1={0} y2={1920} stroke={CY} />)}{Array.from({ length: 25 }, (_, i) => <line key={'h' + i} y1={i * 80} y2={i * 80} x1={0} x2={1080} stroke={CY} />)}</svg></div>; };
const def: StyleDef = { id: 'math-gradient', title: 'Gradient descent', hook: { bg: 'rgba(14,17,23,0.93)', color: WH, accent: YE, font: F.serif }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.serif, size: 58, color: '#fff', dim: '#6d7480', accent: YE, y: 1530 } };
export default def;

// "Anatomy plate": ink-on-cream scientific illustration of a chip, exploded in layers with numbered leader lines.
import React from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, ramp, lerp, pop, clamp01, rnd } from '../engine';

const INK = '#2a211c', RED = '#a8321f', PAPER = '#efe4cc', OCHRE = '#c98a2c', TEAL = '#2f6f6a';
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => <svg width={1080} height={1920} style={{ position: 'absolute' }} fontFamily={F.serif}>{children}</svg>;
const Head: React.FC<{ t: number; plate: string; children: string }> = ({ t, plate, children }) => <g opacity={ramp(t, 0.1, 0.6)}><text x={540} y={200} textAnchor="middle" fontFamily={F.typewriter} fontSize={28} letterSpacing={6} fill={RED}>{plate}</text><text x={540} y={290} textAnchor="middle" fontSize={82} fill={INK}>{children}</text><line x1={240} x2={840} y1={325} y2={325} stroke={INK} strokeWidth={2} /><line x1={240} x2={840} y1={335} y2={335} stroke={INK} strokeWidth={1} /></g>;
// an isometric slab; z is its lift above the board
const slab = (cx: number, cy: number, w: number) => `M ${cx - w} ${cy} L ${cx} ${cy - w * 0.5} L ${cx + w} ${cy} L ${cx} ${cy + w * 0.5} Z`;
const Slab: React.FC<{ cy: number; w: number; fill: string; d?: number; o?: number }> = ({ cy, w, fill, d = 30, o = 1 }) => <g opacity={clamp01(o)} stroke={INK} strokeWidth={3} strokeLinejoin="round">
  <path d={`M ${540 - w} ${cy} L ${540} ${cy + w * 0.5} L ${540 + w} ${cy} L ${540 + w} ${cy + d} L ${540} ${cy + w * 0.5 + d} L ${540 - w} ${cy + d} Z`} fill="#bfae8c" /><path d={slab(540, cy, w)} fill={fill} /></g>;
const Tiles: React.FC<{ cy: number; w: number; n: number; c: string; o?: number; lit?: (i: number) => boolean }> = ({ cy, w, n, c, o = 1, lit }) => <g opacity={clamp01(o)}>{Array.from({ length: n * n }, (_, i) => { const u = (i % n + 0.5) / n - 0.5, v = (Math.floor(i / n) + 0.5) / n - 0.5; const x = 540 + (u - v) * w, y = cy + (u + v) * w * 0.5;
  return <path key={i} d={slab(x, y, w / n * 0.72)} fill={lit?.(i) ? RED : c} stroke={INK} strokeWidth={1.5} />; })}</g>;
const Note: React.FC<{ x: number; y: number; tx: number; ty: number; n: number; k: number; children: string }> = ({ x, y, tx, ty, n, k, children }) => k <= 0 ? null : <g opacity={clamp01(k)}>
  <line x1={x} y1={y} x2={tx} y2={ty - 14} stroke={INK} strokeWidth={2.5} /><circle cx={x} cy={y} r={7} fill={INK} /><circle cx={tx} cy={ty + 24} r={24} fill={RED} /><text x={tx} y={ty + 33} textAnchor="middle" fontSize={28} fill={PAPER}>{n}</text><text x={tx} y={ty + 92} textAnchor="middle" fontSize={44} fontStyle="italic" fill={INK}>{children}</text></g>;
const Board = () => <Slab cy={900} w={440} fill="#7f9a86" d={26} />;
const Chip: React.FC<{ lift: number; t: number; lit?: boolean }> = ({ lift, t, lit }) => <><Slab cy={900 - 40} w={250} fill="#9b9488" /><g transform={`translate(0,${-lift})`}><Slab cy={820} w={250} fill="#d8c8a2" d={18} /><Tiles cy={820} w={230} n={12} c={OCHRE} lit={lit ? (i) => rnd(i + Math.floor(t * 6) * 37) > 0.55 : undefined} /></g></>;
const HBM: React.FC<{ o: number }> = ({ o }) => <g opacity={clamp01(o)}>{[[-340, 0], [340, 0], [-175, -85], [175, -85]].map(([dx, dy], i) => <g key={i} transform={`translate(${dx},${dy})`}>{[0, 1, 2, 3].map((j) => <Slab key={j} cy={880 - j * 20} w={72} fill={TEAL} d={12} />)}</g>)}</g>;
const Cores: React.FC<{ x: number; y: number; n: number; size: number; t: number; at: number; c: string }> = ({ x, y, n, size, t, at, c }) => <g>{Array.from({ length: n * n }, (_, i) => <rect key={i} x={x + (i % n) * size} y={y + Math.floor(i / n) * size} width={size - 6} height={size - 6} fill={c} stroke={INK} strokeWidth={2.5} opacity={clamp01(pop(t, at + rnd(i) * 0.8))} />)}</g>;

const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <Svg><Head t={t} plate="PLATE I">The graphics processor</Head><Board /><HBM o={1} /><Chip t={t} lift={lerp(0, 190, ramp(t, 3, 7))} /></Svg>,
  cpu: ({ t, cue }) => <Svg><Head t={t} plate="PLATE II">The CPU</Head><Cores x={260} y={520} n={2} size={280} t={t} at={0.2} c="#d8c8a2" />
    {[0, 1, 2, 3].map((i) => { const k = (t * 0.8 + i * 0.25) % 1; return <rect key={i} x={290 + (i % 2) * 280} y={550 + Math.floor(i / 2) * 280 + 190} width={214 * k} height={16} fill={RED} opacity={ramp(t, cue('great'), cue('great') + 0.3)} />; })}
    <text x={540} y={1200} textAnchor="middle" fontSize={56} fontStyle="italic" fill={INK} opacity={clamp01(pop(t, cue('few')))}>a few powerful cores</text></Svg>,
  gpu: ({ t, cue }) => <Svg><Head t={t} plate="PLATE III">The GPU</Head><Cores x={160} y={460} n={16} size={48} t={t} at={0.2} c={OCHRE} />
    <text x={540} y={1330} textAnchor="middle" fontSize={56} fontStyle="italic" fill={INK} opacity={clamp01(pop(t, cue('thousands')))}>thousands of simple cores</text></Svg>,
  cluster: ({ t, cue }) => <Svg><Head t={t} plate="PLATE IV">One block, enlarged</Head><Slab cy={820} w={420} fill="#d8c8a2" d={40} /><Tiles cy={820} w={330} n={6} c={OCHRE} />
    <g transform={`translate(0,${-200 * ramp(t, cue('memory') - 0.4, cue('memory') + 0.2)})`} opacity={ramp(t, cue('memory') - 0.4, cue('memory'))}><Slab cy={800} w={190} fill={TEAL} /></g>
    <Note n={1} x={380} y={900} tx={270} ty={1140} k={pop(t, cue('cores'))}>cores</Note><Note n={2} x={620} y={600} tx={810} ty={1140} k={pop(t, cue('memory'))}>fast memory</Note></Svg>,
  memory: ({ t, cue }) => <Svg><Head t={t} plate="PLATE V">Feeding the cores</Head><Board /><HBM o={ramp(t, 0.2, 0.7)} /><Chip t={t} lift={0} />
    {Array.from({ length: 28 }, (_, i) => { const side = i % 2 ? 1 : -1; const k = (t * 1.4 + rnd(i)) % 1; return <circle key={i} cx={540 + side * lerp(330, 60, k)} cy={845 + (rnd(i + 9) - 0.5) * 90} r={10} fill={RED} opacity={ramp(t, cue('feeds') - 0.2, cue('feeds') + 0.2)} />; })}
    <Note n={3} x={880} y={830} tx={720} ty={1170} k={pop(t, cue('high'))}>high bandwidth memory</Note></Svg>,
  matrix: ({ t, cue }) => <Svg><Head t={t} plate="PLATE VI">Neural network maths</Head>{[0, 1].map((m) => <g key={m} transform={`translate(${m ? 600 : 150},540)`}>{Array.from({ length: 16 }, (_, i) => <g key={i} opacity={clamp01(pop(t, 0.3 + rnd(i + m * 20)))}><rect x={(i % 4) * 82} y={Math.floor(i / 4) * 82} width={76} height={76} fill={m ? '#d8c8a2' : '#e3d3ac'} stroke={INK} strokeWidth={2.5} /><text x={(i % 4) * 82 + 38} y={Math.floor(i / 4) * 82 + 52} textAnchor="middle" fontSize={40} fill={INK}>{Math.floor(rnd(i * 3 + m) * 9)}</text></g>)}</g>)}
    <text x={540} y={728} textAnchor="middle" fontSize={90} fill={RED}>×</text><text x={540} y={1100} textAnchor="middle" fontSize={56} fontStyle="italic" fill={INK} opacity={clamp01(pop(t, cue('multiplying')))}>multiply big grids of numbers</text></Svg>,
  parallel: ({ t, cue, dur }) => <Svg><Head t={t} plate="PLATE VII">All at once</Head><g transform="translate(216,460)">{Array.from({ length: 144 }, (_, i) => { const on = t > cue('own') + rnd(i) * 1.2; return <rect key={i} x={(i % 12) * 54} y={Math.floor(i / 12) * 54} width={48} height={48} fill={on ? OCHRE : 'none'} stroke={INK} strokeWidth={2} />; })}</g>
    <text x={540} y={1220} textAnchor="middle" fontSize={56} fontStyle="italic" fill={INK} opacity={clamp01(pop(t, cue('once')))}>every answer cell, independently</text></Svg>,
  takeaway: ({ t, cue }) => <Svg><Head t={t} plate="PLATE VIII">Experts and crowds</Head><Cores x={100} y={560} n={2} size={190} t={t} at={0.3} c="#d8c8a2" /><Cores x={600} y={560} n={12} size={32} t={t} at={cue('crowd') - 0.3} c={OCHRE} />
    <text x={290} y={1030} textAnchor="middle" fontSize={56} fill={INK}>CPU</text><text x={792} y={1030} textAnchor="middle" fontSize={56} fill={INK} opacity={clamp01(pop(t, cue('crowd')))}>GPU</text>
    <text x={540} y={1240} textAnchor="middle" fontSize={76} fontStyle="italic" fill={RED} opacity={clamp01(pop(t, cue('needs')))}>AI needs the crowd.</text></Svg>,
};
const Backdrop: StyleDef['Backdrop'] = () => { useFonts(); return <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% 40%, #f6eeda, ${PAPER} 60%, #ddcca6)` }}><svg width={1080} height={1920}><rect x={36} y={110} width={1008} height={1700} fill="none" stroke={INK} strokeWidth={3} /><rect x={50} y={124} width={980} height={1672} fill="none" stroke={INK} strokeWidth={1} /></svg></div>; };
const def: StyleDef = { id: 'anatomy-gpu', title: 'Anatomy of a GPU', hook: { bg: 'rgba(42,33,28,0.95)', color: PAPER, accent: '#f0a83c', font: F.serif }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.serif, size: 62, color: INK, dim: '#9b8a6c', accent: RED, y: 1500, plate: '#f9f3e2', shadow: 'none' } };
export default def;

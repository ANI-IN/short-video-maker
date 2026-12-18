// "Isometric city of meaning": documents are blocks standing on a tiled plane; distance on the floor is similarity.
import React from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, ramp, lerp, pop, rnd, clamp01 } from '../engine';

const INK = '#1b2440', CORAL = '#ff6b57', TEAL = '#12a594', VIOLET = '#7357ff', SAND = '#f3b23c';
const iso = (u: number, v: number, h = 0): [number, number] => [540 + (u - v) * 61, 600 + (u + v) * 42 - h];
const P = (pts: [number, number][]) => pts.map((p) => p.join(',')).join(' ');
const Block: React.FC<{ u: number; v: number; h: number; c: string; o?: number; s?: number }> = ({ u, v, h, c, o = 1, s = 0.5 }) => o <= 0 ? null : <g opacity={clamp01(o)}>
  <polygon points={P([iso(u - s, v + s), iso(u + s, v + s), iso(u + s, v + s, h), iso(u - s, v + s, h)])} fill={c} style={{ filter: 'brightness(.72)' }} />
  <polygon points={P([iso(u + s, v - s), iso(u + s, v + s), iso(u + s, v + s, h), iso(u + s, v - s, h)])} fill={c} style={{ filter: 'brightness(.86)' }} />
  <polygon points={P([iso(u - s, v - s, h), iso(u + s, v - s, h), iso(u + s, v + s, h), iso(u - s, v + s, h)])} fill={c} /></g>;
const OFF: Record<string, [number, number]> = { puppy: [-135, 40], kitten: [110, 62], leash: [-130, -14], 'tax form': [20, 96], invoice: [-10, -12], recipe: [72, 0], soup: [-60, 34], '“dog”': [70, -26] };
const Label: React.FC<{ u: number; v: number; h: number; o?: number; c?: string; children: string }> = ({ u, v, h, o = 1, c = INK, children }) => { const [bx, by] = iso(u, v, h); const [dx, dy] = OFF[children] ?? [0, 0]; const x = bx + dx, y = by + dy; const w = children.length * 22 + 36;
  return o <= 0 ? null : <g opacity={clamp01(o)}><rect x={x - w / 2} y={y - 68} width={w} height={54} rx={12} fill="#fff" stroke={c} strokeWidth={3} /><text x={x} y={y - 30} textAnchor="middle" fontFamily={F.ui} fontWeight={700} fontSize={36} fill={c}>{children}</text></g>; };
const DOCS: [string, number, number, string][] = [['puppy', 1.6, 6.4, CORAL], ['kitten', 3.8, 7, CORAL], ['leash', 0.8, 4, CORAL], ['tax form', 7, 1.4, VIOLET], ['invoice', 6, 0.6, VIOLET], ['recipe', 7.4, 6.4, SAND], ['soup', 6.4, 7.4, SAND]];
const DOG: [number, number] = [2, 5.2];
const Floor = () => <>{Array.from({ length: 81 }, (_, i) => { const u = i % 9, v = Math.floor(i / 9); return <polygon key={i} points={P([iso(u - 0.5, v - 0.5), iso(u + 0.5, v - 0.5), iso(u + 0.5, v + 0.5), iso(u - 0.5, v + 0.5)])} fill={(u + v) % 2 ? '#e4e9f7' : '#eef1fb'} />; })}</>;
const Docs: React.FC<{ t: number; at: number; labels?: boolean; hit?: number }> = ({ t, at, labels = true, hit = 0 }) => <>{DOCS.map(([n, u, v, c], i) => { const k = pop(t, at + i * 0.18); const near = i < 3; return <g key={n}><Block u={u} v={v} h={(56 + (near ? hit * 46 : 0)) * k} c={c} o={k * (hit && !near ? 1 - 0.65 * hit : 1)} />{labels && <Label u={u} v={v} h={(56 + (near ? hit * 46 : 0)) * k} c={c} o={k * (hit && !near ? 1 - 0.65 * hit : 1)}>{n}</Label>}</g>; })}</>;
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => <svg width={1080} height={1920} style={{ position: 'absolute' }}>{children}</svg>;
const Head: React.FC<{ t: number; children: string; sub?: string; subO?: number }> = ({ t, children, sub, subO = 1 }) => <div style={{ position: 'absolute', left: 60, right: 60, top: 170, textAlign: 'center', fontFamily: F.ui, color: INK, opacity: ramp(t, 0.1, 0.6) }}>
  <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.1 }}>{children}</div>{sub && <div style={{ fontSize: 36, marginTop: 16, color: '#5a648a', opacity: clamp01(subO) }}>{sub}</div>}</div>;
const nums = (t: number) => Array.from({ length: 5 }, (_, i) => (rnd(i + 3) * 2 - 1).toFixed(2)).join(', ');

const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <><Head t={t}>Search that understands</Head><Svg><Floor /><Docs t={t} at={0.1} /></Svg></>,
  keyword: ({ t, cue }) => <><Head t={t} sub="match the letters d-o-g" subO={pop(t, cue('matched'))}>Keyword search</Head><Svg><Floor /><Docs t={t} at={-3} />
    <rect x={300} y={430} width={480} height={96} rx={48} fill="#fff" stroke={INK} strokeWidth={4} /><text x={540} y={494} textAnchor="middle" fontFamily={F.mono} fontSize={48} fill={INK}>dog</text>
    <text x={540} y={1420} textAnchor="middle" fontFamily={F.ui} fontWeight={800} fontSize={64} fill={CORAL} opacity={clamp01(pop(t, cue('nothing')))}>0 results</text></Svg></>,
  embed: ({ t, cue }) => <><Head t={t} sub="text → a long list of numbers">Embeddings</Head><Svg><Floor /><Block u={4} v={4} h={130 * pop(t, 0.3)} c={TEAL} s={0.9} /><Label u={4} v={4} h={150} c={TEAL} o={pop(t, 0.5)}>“a small puppy”</Label>
    <text x={540} y={1400} textAnchor="middle" fontFamily={F.mono} fontSize={46} fill={INK} opacity={clamp01(pop(t, cue('numbers')))}>[ {nums(t)}, … ]</text></Svg></>,
  space: ({ t, cue }) => <><Head t={t} sub="close = similar meaning" subO={pop(t, cue('close'))}>Meaning as location</Head><Svg><Floor /><Docs t={t} at={cue('location') - 0.2} />
    {([['pets', 2.3, 5.9, CORAL], ['money', 6.5, 1, VIOLET], ['food', 6.9, 6.9, SAND]] as const).map(([n, u, v, c]) => { const [x, y] = iso(u, v); return <g key={n} opacity={clamp01(pop(t, cue('close')))}><ellipse cx={x} cy={y} rx={150} ry={88} fill="none" stroke={c} strokeWidth={5} strokeDasharray="14 10" /><text x={x} y={y + 140} textAnchor="middle" fontFamily={F.ui} fontWeight={800} fontSize={40} fill={c}>{n}</text></g>; })}</Svg></>,
  query: ({ t, cue }) => <><Head t={t} sub="same model, same kind of numbers">Your question is a point</Head><Svg><Floor /><Docs t={t} at={-3} /><Block u={DOG[0]} v={DOG[1]} h={130} c={TEAL} o={ramp(t, 0.2, 0.5)} s={0.3} />
    <g transform={`translate(0,${-400 * (1 - ramp(t, 0.2, cue('point')))})`}><Label u={DOG[0]} v={DOG[1]} h={170} c={TEAL}>“dog”</Label></g></Svg></>,
  nearest: ({ t, cue }) => { const hit = ramp(t, cue('nearest'), cue('nearest') + 0.8); return <><Head t={t} sub="the closest points win">Nearest neighbors</Head><Svg><Floor />
    {DOCS.map(([n, u, v], i) => { if (i > 3) return null; const k = ramp(t, cue('returns') + i * 0.2, cue('returns') + 0.6 + i * 0.2); const [a, b] = iso(...DOG); const [c, d] = iso(u, v); return <line key={n} x1={a} y1={b} x2={lerp(a, c, k)} y2={lerp(b, d, k)} stroke={i < 3 ? TEAL : '#b7bdd6'} strokeWidth={i < 3 ? 10 : 4} strokeDasharray={i < 3 ? undefined : '12 12'} />; })}
    <Docs t={t} at={-3} hit={hit} /><Block u={DOG[0]} v={DOG[1]} h={130} c={TEAL} s={0.3} /><Label u={DOG[0]} v={DOG[1]} h={170} c={TEAL}>“dog”</Label></Svg></>; },
  index: ({ t, cue }) => { const route: [number, number][] = [[8, 0], [6, 3], [4, 3.5], [3, 5], [1.6, 6.4]]; const s = ramp(t, cue('jumps') - 0.3, cue('fast') + 0.3) * 4; return <><Head t={t} sub="approximate nearest neighbor search" subO={pop(t, cue('index'))}>Don’t check them all</Head><Svg><Floor />
    {Array.from({ length: 60 }, (_, i) => <Block key={i} u={rnd(i) * 8} v={rnd(i + 99) * 8} h={16 + rnd(i + 5) * 20} c="#9aa4c8" o={ramp(t, 0.1 + i * 0.012, 0.5 + i * 0.012)} s={0.14} />)}
    {route.slice(1).map((p, i) => { const k = clamp01(s - i); if (k <= 0) return null; const [a, b] = iso(...route[i]); const [c, d] = iso(...p); return <g key={i}><path d={`M ${a} ${b} Q ${(a + c) / 2} ${Math.min(b, d) - 150} ${c} ${d}`} fill="none" stroke={CORAL} strokeWidth={8} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} />{k >= 1 && <circle cx={c} cy={d} r={16} fill={CORAL} />}</g>; })}
    <Label u={2.2} v={6.4} h={60} c={CORAL} o={pop(t, cue('matches'))}>puppy</Label></Svg></>; },
  takeaway: ({ t, cue }) => <><Head t={t} sub="meaning → distance">Search by meaning</Head><Svg><Floor /><Docs t={t} at={-3} hit={ramp(t, 0.3, 1)} /><Block u={DOG[0]} v={DOG[1]} h={130} c={TEAL} s={0.3} />
    {([['recommendations', 'recommendations', CORAL, 1310], ['documents for chatbots', 'documents', TEAL, 1400]] as const).map(([s, w, c, y]) => <g key={s} opacity={clamp01(pop(t, cue(w)))}><rect x={230} y={y} width={620} height={76} rx={38} fill={c} /><text x={540} y={y + 52} textAnchor="middle" fontFamily={F.ui} fontWeight={800} fontSize={40} fill="#fff">{s}</text></g>)}</Svg></>,
};
const Backdrop: StyleDef['Backdrop'] = () => { useFonts(); return <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,#fbfcff,#dfe5f8)' }} />; };
const def: StyleDef = { id: 'iso-vectors', title: 'How search finds meaning', hook: { bg: 'rgba(27,36,64,0.96)', color: '#fff', accent: CORAL, font: F.ui }, transition: 'zoom', Backdrop, scenes,
  captions: { font: F.ui, size: 56, color: '#fff', dim: '#97a0c4', accent: '#ffd34d', y: 1540, plate: 'rgba(27,36,64,0.96)', shadow: 'none' } };
export default def;

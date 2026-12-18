// "Blueprint": white-line engineering drawing on cyan-blue drafting paper; one array of slots stays on the sheet.
import React from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, ramp, lerp, pop, clamp01 } from '../engine';

const LN = '#eaf6ff', HI = '#ffd34d', DIM = '#8ec5ee';
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => <svg width={1080} height={1920} style={{ position: 'absolute' }} fontFamily={F.mono}>{children}</svg>;
const T: React.FC<{ x: number; y: number; s?: number; c?: string; o?: number; a?: 'start' | 'middle' | 'end'; children: React.ReactNode }> = ({ x, y, s = 40, c = LN, o = 1, a = 'middle', children }) => <text x={x} y={y} fontSize={s} fill={c} opacity={clamp01(o)} textAnchor={a}>{children}</text>;
const Box: React.FC<{ x: number; y: number; w: number; h: number; k?: number; c?: string; fill?: string }> = ({ x, y, w, h, k = 1, c = LN, fill = 'none' }) => k <= 0 ? null : <rect x={x} y={y} width={w} height={h} fill={fill} stroke={c} strokeWidth={4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} />;
const Arrow: React.FC<{ a: [number, number]; b: [number, number]; k: number; c?: string }> = ({ a, b, k, c = HI }) => { if (k <= 0) return null; const x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k); const g = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return <g stroke={c} strokeWidth={6} fill="none"><line x1={a[0]} y1={a[1]} x2={x} y2={y} /><path d={`M ${x - 24 * Math.cos(g - 0.5)} ${y - 24 * Math.sin(g - 0.5)} L ${x} ${y} L ${x - 24 * Math.cos(g + 0.5)} ${y - 24 * Math.sin(g + 0.5)}`} /></g>; };
const Title: React.FC<{ t: number; n: string; children: string }> = ({ t, n, children }) => <g opacity={ramp(t, 0.1, 0.6)}><T x={540} y={220} s={30} c={DIM}>{`FIG. ${n}`}</T><T x={540} y={300} s={60}>{children}</T><line x1={540 - 380 * ramp(t, 0.2, 1)} x2={540 + 380 * ramp(t, 0.2, 1)} y1={340} y2={340} stroke={DIM} strokeWidth={3} /></g>;
const SY = 700, SH = 92;
const Slots: React.FC<{ fill?: Record<number, string>; hot?: number; n?: number; k?: number }> = ({ fill = {}, hot = -1, n = 7, k = 1 }) => <>{Array.from({ length: n }, (_, i) => <g key={i}>
  <Box x={430} y={SY + i * SH} w={500} h={SH} k={k} c={i === hot ? HI : LN} fill={i === hot ? 'rgba(255,211,77,.18)' : 'none'} /><T x={395} y={SY + i * SH + 60} s={36} c={DIM} a="end" o={k}>{i}</T>{fill[i] && <T x={680} y={SY + i * SH + 61}>{fill[i]}</T>}</g>)}</>;
const Key: React.FC<{ y: number; name: string; o?: number }> = ({ y, name, o = 1 }) => <g opacity={clamp01(o)}><Box x={90} y={y} w={260} h={90} /><T x={220} y={y + 58}>{name}</T></g>;
const Fn: React.FC<{ y: number; o?: number }> = ({ y, o = 1 }) => <g opacity={clamp01(o)}><Box x={400} y={y} w={280} h={100} c={HI} /><T x={540} y={y + 64} c={HI}>hash( )</T></g>;
const data = { 1: 'Ravi → 555-0142', 3: 'Maya → 555-0199', 5: 'Liam → 555-0123' };

const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <Svg><Title t={t} n="0">The hash map</Title><Slots fill={data} k={ramp(t, 0.2, 1.4)} /></Svg>,
  slow: ({ t, cue, dur }) => { const n = Math.floor(ramp(t, cue('check'), dur - 0.4, (x) => x) * 9);
    const names = ['Ava', 'Ben', 'Cara', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivan', 'Maya'];
    return <Svg><Title t={t} n="1">Check one by one</Title>{names.map((s, i) => <g key={s}><Box x={240} y={430 + i * 86} w={600} h={76} c={i === n ? HI : i < n ? DIM : LN} fill={i === n ? 'rgba(255,211,77,.2)' : 'none'} /><T x={540} y={482 + i * 86} c={i < n ? DIM : LN}>{s}</T>{i < n && <T x={800} y={482 + i * 86} c={DIM}>✗</T>}</g>)}
      <T x={540} y={1400} s={52} c={HI} o={pop(t, cue('million'))}>up to 1,000,000 checks</T></Svg>; },
  hash: ({ t, cue }) => <Svg><Title t={t} n="2">A hash function</Title><Key y={560} name="“Maya”" o={ramp(t, 0.3, 0.8)} /><Arrow a={[350, 610]} b={[400, 760]} k={ramp(t, cue('turns') - 0.2, cue('turns') + 0.3)} />
    <Fn y={770} o={pop(t, cue('function'))} /><Arrow a={[540, 870]} b={[540, 1010]} k={ramp(t, cue('number') - 0.2, cue('number') + 0.3)} /><T x={540} y={1120} s={110} c={HI} o={pop(t, cue('number'))}>8,341</T>
    <T x={540} y={1300} s={46} o={pop(t, cue('always'))}>same name → same number</T></Svg>,
  bucket: ({ t, cue }) => <Svg><Title t={t} n="3">Number → slot</Title><T x={540} y={480} s={54} c={HI} o={pop(t, 0.2)}>8,341 mod 7 = 4</T><T x={540} y={560} s={32} c={DIM} o={pop(t, 0.5)}>(remainder after dividing by the array size)</T>
    <Slots hot={t > cue('slot') ? 4 : -1} fill={t > cue('value') ? { 4: 'Maya → 555-0199' } : {}} /><Arrow a={[960, 560]} b={[960, SY + 4 * SH + 46]} k={ramp(t, cue('picks'), cue('slot'))} /></Svg>,
  lookup: ({ t, cue }) => <Svg><Title t={t} n="4">Lookup: jump straight there</Title><Key y={440} name="“Maya”" /><Fn y={430} o={pop(t, cue('hash'))} /><Slots fill={{ 1: 'Ravi', 4: 'Maya → 555-0199', 6: 'Liam' }} hot={t > cue('jump') + 0.3 ? 4 : -1} />
    <Arrow a={[540, 540]} b={[960, SY + 4 * SH + 46]} k={ramp(t, cue('jump') - 0.2, cue('jump') + 0.35)} /><T x={540} y={1430} s={52} c={HI} o={pop(t, cue('slot'))}>1 step, not 1,000,000</T></Svg>,
  collide: ({ t, cue }) => <Svg><Title t={t} n="5">Collision</Title><g transform="translate(330,0)"><Key y={430} name="“Maya”" /><Key y={540} name="“Noah”" o={ramp(t, 0.2, 0.6)} /></g><Slots hot={4} fill={{ 4: 'Maya' }} />
    <Arrow a={[680, 475]} b={[935, SY + 4 * SH + 30]} k={ramp(t, 0.5, 1.1)} /><Arrow a={[680, 585]} b={[935, SY + 4 * SH + 65]} k={ramp(t, cue('same') - 0.3, cue('same') + 0.3)} />
    <g opacity={clamp01(pop(t, cue('list')))}><Box x={700} y={SY + 4 * SH + 12} w={210} h={68} c={HI} /><T x={805} y={SY + 4 * SH + 60} c={HI}>→ Noah</T></g></Svg>,
  resize: ({ t, cue }) => { const g = ramp(t, cue('grows') - 0.2, cue('grows') + 0.6); const names = ['Ava', 'Ben', 'Maya', 'Noah', 'Liam', 'Ravi', 'Eli'];
    return <Svg><Title t={t} n="6">Grow and rehash</Title>{Array.from({ length: 14 }, (_, i) => { const show = i < 7 ? 1 : g; const y = 420 + i * lerp(130, 74, g), h = lerp(130, 74, g);
      return <g key={i} opacity={show}><Box x={330} y={y} w={520} h={h} /><T x={295} y={y + h * 0.66} s={30} c={DIM} a="end">{i}</T></g>; })}
      {names.map((s, i) => { const to = [1, 9, 4, 11, 6, 13, 2][i]; const m = ramp(t, cue('again') - 0.5 + i * 0.08, cue('again') + 0.1 + i * 0.08); return <T key={s} x={590} y={420 + lerp(i, to, m) * lerp(130, 74, g) + lerp(130, 74, g) * 0.68} c={HI}>{s}</T>; })}</Svg>; },
  takeaway: ({ t, cue }) => <Svg><Title t={t} n="7">The idea</Title><T x={540} y={640} s={66} o={ramp(t, 0.3, 0.8)}>Don’t search.</T><T x={540} y={750} s={66} c={HI} o={pop(t, cue('compute'))}>Compute where it is.</T>
    <line x1={170} y1={1280} x2={930} y2={1280} stroke={LN} strokeWidth={4} /><line x1={170} y1={1280} x2={170} y2={880} stroke={LN} strokeWidth={4} />
    <line x1={170} y1={1270} x2={lerp(170, 900, ramp(t, cue('average'), cue('average') + 1.5))} y2={lerp(1270, 900, ramp(t, cue('average'), cue('average') + 1.5))} stroke={DIM} strokeWidth={8} /><T x={700} y={960} c={DIM}>scan</T>
    <line x1={170} y1={1220} x2={lerp(170, 930, ramp(t, cue('same'), cue('same') + 1.5))} y2={1220} stroke={HI} strokeWidth={10} /><T x={770} y={1190} c={HI} o={pop(t, cue('same'))}>hash map</T><T x={540} y={1350} s={32} c={DIM}>time vs. number of entries (average case)</T></Svg>,
};
const Backdrop: StyleDef['Backdrop'] = () => { useFonts(); return <div style={{ position: 'absolute', inset: 0, background: '#0d4f8b' }}><svg width={1080} height={1920}>
  {Array.from({ length: 28 }, (_, i) => <line key={'v' + i} x1={i * 40} x2={i * 40} y1={0} y2={1920} stroke="#fff" opacity={i % 5 ? 0.06 : 0.14} />)}{Array.from({ length: 49 }, (_, i) => <line key={'h' + i} y1={i * 40} y2={i * 40} x1={0} x2={1080} stroke="#fff" opacity={i % 5 ? 0.06 : 0.14} />)}
  <rect x={40} y={90} width={1000} height={1740} fill="none" stroke="#fff" strokeWidth={3} opacity={0.5} /></svg></div>; };
const def: StyleDef = { id: 'blueprint-hashmap', title: 'How a hash map works', hook: { bg: 'rgba(13,79,139,0.94)', color: LN, accent: HI, font: F.mono }, transition: 'iris', Backdrop, scenes,
  captions: { font: F.mono, size: 50, color: LN, dim: '#7fb2dd', accent: HI, y: 1540, plate: 'rgba(6,45,82,0.95)' } };
export default def;

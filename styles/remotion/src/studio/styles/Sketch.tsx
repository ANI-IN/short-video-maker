// "Notebook sketch": everything is drawn stroke by stroke in ink on ruled paper, with a seeded hand wobble.
import React from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, ramp, lerp, rnd, pop } from '../engine';

const INK = '#1d2740', RED = '#d6452f', BLUE = '#2456c9', GREEN = '#1f8a5b';
type Pt = [number, number];
// wobbly polyline through points; same seed -> same line on every frame
const hand = (pts: Pt[], seed: number, amp = 4) => {
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 70));
    for (let j = 1; j <= n; j++) { const k = j / n, w = j === n ? 0.3 : 1; d += ` L ${lerp(x0, x1, k) + (rnd(seed + i * 31 + j) - 0.5) * amp * 2 * w} ${lerp(y0, y1, k) + (rnd(seed + i * 57 + j) - 0.5) * amp * 2 * w}`; }
  }
  return d;
};
const Ink: React.FC<{ d: string; k: number; c?: string; w?: number; fill?: string }> = ({ d, k, c = INK, w = 7, fill = 'none' }) => k <= 0 ? null :
  <path d={d} pathLength={1} fill={k > 0.98 ? fill : 'none'} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - Math.min(1, k)} />;
const box = (x: number, y: number, w: number, h: number, s: number) => hand([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y - 4]], s);
const circle = (cx: number, cy: number, r: number, s: number) => hand(Array.from({ length: 22 }, (_, i) => [cx + Math.cos(i / 20 * 6.283) * r, cy + Math.sin(i / 20 * 6.283) * r] as Pt), s, 3);
const Txt: React.FC<{ x: number; y: number; k: number; size?: number; c?: string; children: React.ReactNode }> = ({ x, y, k, size = 52, c = INK, children }) =>
  <text x={x} y={y} textAnchor="middle" fontFamily={F.hand} fontSize={size} fill={c} opacity={Math.max(0, Math.min(1, k))}>{children}</text>;
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => <svg width={1080} height={1920} style={{ position: 'absolute' }}><g transform="translate(0,120)">{children}</g></svg>;
const Title: React.FC<{ t: number; children: string; c?: string }> = ({ t, children, c = INK }) => {
  const k = ramp(t, 0.1, 0.9);
  return <><Txt x={540} y={270} size={84} c={c} k={k}>{children}</Txt><Ink d={hand([[540 - children.length * 17, 305], [540 + children.length * 17, 300]], 9)} k={ramp(t, 0.5, 1.1)} c={RED} /></>;
};

const laptop = (x: number, y: number, k: number) => <><Ink d={box(x - 130, y - 110, 260, 180, 3)} k={k} /><Ink d={hand([[x - 175, y + 105], [x - 130, y + 72], [x + 130, y + 72], [x + 175, y + 105], [x - 175, y + 105]], 4)} k={k} /><Txt x={x} y={y + 175} k={k}>you</Txt></>;
const server = (x: number, y: number, k: number) => <><Ink d={box(x - 100, y - 130, 200, 260, 5)} k={k} />{[0, 1, 2].map((i) => <Ink key={i} d={hand([[x - 66, y - 70 + i * 68], [x + 66, y - 70 + i * 68]], 11 + i)} k={k} />)}<Txt x={x} y={y + 195} k={k}>website</Txt></>;
const snoop = (x: number, y: number, k: number) => <><Ink d={circle(x, y, 62, 21)} k={k} c={RED} /><Ink d={circle(x - 22, y - 8, 9, 22)} k={k} c={RED} /><Ink d={circle(x + 22, y - 8, 9, 23)} k={k} c={RED} /><Ink d={hand([[x - 30, y + 30], [x, y + 18], [x + 30, y + 30]], 24)} k={k} c={RED} /><Txt x={x} y={y + 125} k={k} c={RED}>snoop</Txt></>;
const envelope = (x: number, y: number, locked: boolean) => <g><rect x={x - 90} y={y - 58} width={180} height={116} fill="#fffdf6" /><path d={box(x - 90, y - 58, 180, 116, 41)} fill="none" stroke={INK} strokeWidth={6} />
  <path d={hand([[x - 90, y - 58], [x, y + 8], [x + 90, y - 58]], 42)} fill="none" stroke={INK} strokeWidth={6} />{locked && <g><rect x={x - 26} y={y - 2} width={52} height={44} fill={GREEN} /><path d={`M ${x - 16} ${y - 2} v -14 a 16 16 0 0 1 32 0 v 14`} fill="none" stroke={GREEN} strokeWidth={8} /></g>}</g>;
const lock = (x: number, y: number, k: number) => <><Ink d={box(x - 90, y, 180, 140, 51)} k={k} c={GREEN} w={10} /><Ink d={`M ${x - 55} ${y} v -55 a 55 55 0 0 1 110 0 v 55`} k={k} c={GREEN} w={10} /><Ink d={circle(x, y + 62, 16, 52)} k={k} c={GREEN} /></>;
const travel = (t: number, at: number, a: Pt, b: Pt): Pt => { const k = ramp(t, at, at + 1.6); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };

const A: Pt = [230, 900], B: Pt = [850, 900];
const net = (k: number) => <>{laptop(A[0], A[1], k)}{server(B[0], B[1], k)}</>;

const scenes: StyleDef['scenes'] = {
  hook: ({ t, cue }: SceneProps) => <Svg><Title t={t}>Who can read this?</Title>{net(ramp(t, 0, 0.8))}
    <Ink d={box(250, 470, 580, 130, 61)} k={ramp(t, cue('password') - 0.2, cue('password') + 0.5)} c={BLUE} /><Txt x={540} y={558} size={64} k={pop(t, cue('password'))}>password: ••••••••</Txt>
    {snoop(540, 1100, ramp(t, cue('person') - 0.2, cue('person') + 0.8))}</Svg>,
  plain: ({ t, cue }) => { const [x] = travel(t, cue('travels'), A, B); return <Svg><Title t={t}>Plain HTTP: a postcard</Title>{net(1)}
    <g transform={`translate(${x},690)`}><rect x={-150} y={-70} width={300} height={140} fill="#fffdf6" stroke={INK} strokeWidth={6} /><text textAnchor="middle" y={16} fontFamily={F.hand} fontSize={46} fill={INK}>pass: hunter2</text></g>
    {snoop(540, 1100, 1)}<Ink d={hand([[540, 1025], [540, 800]], 62)} k={ramp(t, cue('read') - 0.3, cue('read') + 0.3)} c={RED} /></Svg>; },
  hello: ({ t, cue }) => { const [x, y] = travel(t, cue('hello'), [230, 660], [850, 660]); return <Svg><Title t={t}>Step 1: say hello</Title>{net(1)}
    <Ink d={hand([[240, 660], [840, 660]], 63)} k={ramp(t, 0.6, 1.6)} c={BLUE} />{envelope(x, y, false)}<Txt x={540} y={1220} size={60} k={pop(t, cue('hello') + 0.3)}>“here is what I support”</Txt></Svg>; },
  cert: ({ t, cue }) => <Svg><Title t={t}>Step 2: the certificate</Title>
    <Ink d={box(160, 420, 760, 720, 71)} k={ramp(t, cue('certificate') - 0.5, cue('certificate') + 0.5)} />
    <Txt x={540} y={520} size={66} k={pop(t, cue('certificate'))}>CERTIFICATE</Txt><Txt x={540} y={660} k={pop(t, cue('contains'))}>name: example.com</Txt>
    <Txt x={540} y={780} k={pop(t, cue('public'))} c={BLUE}>public key: 🔑 A9F3…</Txt><Txt x={540} y={900} k={pop(t, cue('signed'))}>signed by a trusted authority</Txt>
    <Ink d={circle(700, 1020, 80, 72)} k={ramp(t, cue('signed'), cue('signed') + 0.7)} c={RED} w={9} /><Txt x={700} y={1037} c={RED} k={pop(t, cue('signed') + 0.6)}>SEAL</Txt></Svg>,
  check: ({ t, cue }) => <Svg><Title t={t}>Step 3: check it</Title>
    {[['signature is valid', 'signature'], ['name matches the address', 'name'], ['not expired', 'name']].map(([s, w], i) => <g key={s}><Ink d={box(150, 450 + i * 170, 90, 90, 80 + i)} k={ramp(t, 0.4 + i * 0.2, 1 + i * 0.2)} />
      <Ink d={hand([[170, 500 + i * 170], [195, 525 + i * 170], [265, 440 + i * 170]], 83 + i)} k={ramp(t, cue(w) + i * 0.3, cue(w) + 0.5 + i * 0.3)} c={GREEN} w={12} /><text x={300} y={515 + i * 170} fontFamily={F.hand} fontSize={56} fill={INK}>{s}</text></g>)}
    <Ink d={hand([[540, 990], [690, 1220], [390, 1220], [540, 986]], 90)} k={ramp(t, cue('warning') - 0.6, cue('warning'))} c={RED} w={10} /><Txt x={540} y={1180} size={110} c={RED} k={pop(t, cue('warning'))}>!</Txt></Svg>,
  keys: ({ t, cue }) => <Svg><Title t={t}>Step 4: agree on a secret</Title>{net(1)}
    {[0, 1].map((i) => { const [x, y] = travel(t, cue('exchange') + i * 0.3, i ? [850, 640] : [230, 640], i ? [230, 720] : [850, 560]); return <g key={i}><Ink d={hand([i ? [840, 640] : [240, 640], i ? [240, 720] : [840, 560]], 91 + i)} k={ramp(t, 0.5, 1.4)} c={BLUE} /><text x={x} y={y} textAnchor="middle" fontSize={64}>🧩</text></g>; })}
    <Txt x={540} y={480} k={pop(t, cue('exchange'))}>public halves cross the network</Txt>
    {[230, 850].map((x) => <g key={x} opacity={Math.min(1, pop(t, cue('secret')))}><text x={x} y={1190} textAnchor="middle" fontSize={96}>🔑</text></g>)}
    <Txt x={540} y={1180} size={60} c={GREEN} k={pop(t, cue('secret'))}>same secret</Txt><Txt x={540} y={1300} k={pop(t, cue('without'))}>never sent across</Txt></Svg>,
  locked: ({ t, cue }) => { const [x] = travel(t, cue('encrypted'), A, B); return <Svg><Title t={t}>Now it’s locked</Title>{net(1)}{envelope(x, 690, true)}{snoop(540, 1100, 1)}
    <Txt x={540} y={500} size={60} c={RED} k={pop(t, cue('scrambled'))}>snoop sees: x8#Qv!2kz@L…</Txt></Svg>; },
  takeaway: ({ t, cue }) => <Svg><Title t={t}>Remember</Title>{lock(540, 560, ramp(t, 0.2, 1.3))}
    <Txt x={540} y={900} size={76} c={GREEN} k={pop(t, cue('private'))}>🔒 = private connection</Txt><Txt x={540} y={1060} size={76} k={pop(t, cue('not'))}>🔒 ≠ honest website</Txt>
    <Ink d={hand([[200, 1100], [880, 1095]], 99)} k={ramp(t, cue('honest'), cue('honest') + 0.6)} c={RED} w={10} /></Svg>,
};
const Backdrop: StyleDef['Backdrop'] = () => { useFonts(); return <div style={{ position: 'absolute', inset: 0, background: '#f8f3e6' }}>
  <svg width={1080} height={1920}>{Array.from({ length: 27 }, (_, i) => <line key={i} x1={0} x2={1080} y1={170 + i * 66} y2={170 + i * 66} stroke="#c9d6ea" strokeWidth={2} />)}
    <line x1={76} x2={76} y1={0} y2={1920} stroke="#e8a59a" strokeWidth={3} /><line x1={1004} x2={1004} y1={0} y2={1920} stroke="#e8a59a" strokeWidth={3} /></svg></div>; };
const def: StyleDef = { id: 'sketch-https', title: 'How HTTPS keeps secrets', hook: { bg: '#f8f3e6', color: INK, accent: RED, font: F.hand }, transition: 'wipe', Backdrop, scenes,
  captions: { font: F.hand, size: 70, color: INK, dim: '#8a90a3', accent: RED, y: 1500, plate: '#fff7c9', shadow: 'none' } };
export default def;

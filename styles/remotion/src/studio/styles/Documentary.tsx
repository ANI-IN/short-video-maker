// "Archive documentary": sepia-black film, giant years on a moving timeline, typewriter captions, grain and vignette.
// All images are drawn diagrams; no photographs or likenesses of real people.
import React from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, ramp, lerp, pop, rnd, clamp01 } from '../engine';

const P = '#e9ddc3', A = '#d99a3f', R = '#c4503a';
const Svg: React.FC<{ t: number; dur: number; children: React.ReactNode }> = ({ t, dur, children }) => <svg width={1080} height={1920} style={{ position: 'absolute' }}><g transform={`translate(540,900) scale(${1 + 0.06 * t / dur}) translate(-540,-900)`}>{children}</g></svg>;
const Year: React.FC<{ t: number; y: string; what: string }> = ({ t, y, what }) => <g opacity={ramp(t, 0.1, 0.7)}><text x={540} y={380} textAnchor="middle" fontFamily={F.serif} fontSize={260} fill={P}>{y}</text><line x1={540 - 300 * ramp(t, 0.3, 1.1)} x2={540 + 300 * ramp(t, 0.3, 1.1)} y1={420} y2={420} stroke={A} strokeWidth={5} /><text x={540} y={490} textAnchor="middle" fontFamily={F.typewriter} fontSize={42} fill={A}>{what}</text></g>;
const Node: React.FC<{ x: number; y: number; r?: number; on?: number; o?: number }> = ({ x, y, r = 30, on = 0, o = 1 }) => <circle cx={x} cy={y} r={r} fill={on > 0.5 ? A : '#1b1611'} stroke={P} strokeWidth={5} opacity={clamp01(o)} />;
const Net: React.FC<{ layers: number[]; t: number; at: number; y?: number; signal?: number; h?: number }> = ({ layers, t, at, y = 900, signal = 0, h = 560 }) => {
  const pos = (l: number, i: number): [number, number] => [180 + l * (720 / Math.max(1, layers.length - 1)), y - h / 2 + (i + 0.5) * (h / layers[l])];
  const front = signal ? (signal > 0 ? (t * 1.3) % 1 : 1 - (t * 1.3) % 1) * (layers.length - 1) : -9;
  return <g opacity={ramp(t, at, at + 0.6)}>{layers.slice(1).flatMap((n, l) => Array.from({ length: n * layers[l] }, (_, k) => { const a = pos(l, k % layers[l]), b = pos(l + 1, Math.floor(k / layers[l])); return <line key={`${l}-${k}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={signal && Math.abs(front - l - 0.5) < 0.5 ? (signal > 0 ? A : R) : P} strokeOpacity={signal && Math.abs(front - l - 0.5) < 0.5 ? 0.9 : 0.25} strokeWidth={3} />; }))}
    {layers.flatMap((n, l) => Array.from({ length: n }, (_, i) => { const [x, yy] = pos(l, i); return <Node key={`${l}n${i}`} x={x} y={yy} r={Math.min(30, h / n / 2.6)} on={signal && Math.abs(front - l) < 0.5 ? 1 : 0} />; }))}</g>;
};
const Note: React.FC<{ k: number; y?: number; c?: string; children: string }> = ({ k, y = 1320, c = P, children }) => <text x={540} y={y} textAnchor="middle" fontFamily={F.serif} fontStyle="italic" fontSize={62} fill={c} opacity={clamp01(k)}>{children}</text>;
// a 5x7 handwritten-style "3" as pixels
const THREE = ['01110', '10001', '00001', '00110', '00001', '10001', '01110'];

const scenes: StyleDef['scenes'] = {
  hook: ({ t, dur }: SceneProps) => <Svg t={t} dur={dur}><Year t={t} y="1958" what="a machine that learns" /><Net layers={[5, 1]} t={t} at={0.2} signal={1} /></Svg>,
  perceptron: ({ t, dur, cue }) => <Svg t={t} dur={dur}><Year t={t} y="1958" what="the perceptron · F. Rosenblatt" /><Net layers={[4, 1]} t={t} at={0.2} signal={t > cue('adjusted') ? -1 : 1} /><Note k={pop(t, cue('wrong'))}>wrong? adjust the weights</Note></Svg>,
  winter: ({ t, dur, cue }) => <Svg t={t} dur={dur}><Year t={t} y="1969" what="“Perceptrons” · Minsky & Papert" />
    {([[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]] as const).map(([a, b, v], i) => <circle key={i} cx={300 + a * 480} cy={1150 - b * 480} r={44} fill={v ? A : 'none'} stroke={P} strokeWidth={6} opacity={clamp01(pop(t, 0.3 + i * 0.25))} />)}
    <line x1={200} x2={880} y1={lerp(800, 1100, ramp(t, cue('single'), cue('faded'), (k) => 0.5 - 0.5 * Math.cos(k * 9.42)))} y2={lerp(1150, 650, ramp(t, cue('single'), cue('faded'), (k) => 0.5 - 0.5 * Math.cos(k * 6.28)))} stroke={R} strokeWidth={8} opacity={ramp(t, cue('single'), cue('single') + 0.3)} />
    <Note k={pop(t, cue('could'))} c={R}>one straight line cannot separate these</Note></Svg>,
  backprop: ({ t, dur, cue }) => <Svg t={t} dur={dur}><Year t={t} y="1986" what="backpropagation" /><Net layers={[3, 5, 5, 2]} t={t} at={0.2} signal={t > cue('practical') ? -1 : 1} /><Note k={pop(t, cue('layers'))}>errors flow backward, layer by layer</Note></Svg>,
  digits: ({ t, dur, cue }) => <Svg t={t} dur={dur}><Year t={t} y="1990s" what="reading handwritten digits" />{THREE.flatMap((r, j) => r.split('').map((v, i) => <rect key={`${i}-${j}`} x={190 + i * 70} y={650 + j * 70} width={64} height={64} fill={v === '1' ? P : '#241d16'} opacity={clamp01(pop(t, 0.3 + rnd(i + j * 5) * 0.8))} />))}
    <path d="M 580 895 H 700" stroke={A} strokeWidth={10} /><text x={830} y={990} textAnchor="middle" fontFamily={F.serif} fontSize={300} fill={A} opacity={clamp01(pop(t, cue('numbers')))}>3</text><Note k={pop(t, cue('bank'))}>bank checks</Note></Svg>,
  alexnet: ({ t, dur, cue }) => <Svg t={t} dur={dur}><Year t={t} y="2012" what="AlexNet · ImageNet contest" />{([['next best', 26.2, '#5b5348', 0], ['AlexNet', 15.3, A, 1]] as const).map(([n, v, c, i]) => { const h = v * 22 * ramp(t, cue('crushed') - 0.3 + i * 0.2, cue('crushed') + 0.7 + i * 0.2); return <g key={n}><rect x={270 + i * 340} y={1210 - h} width={200} height={h} fill={c} /><text x={370 + i * 340} y={1180 - h} textAnchor="middle" fontFamily={F.typewriter} fontSize={56} fill={P}>{v}%</text><text x={370 + i * 340} y={1270} textAnchor="middle" fontFamily={F.typewriter} fontSize={38} fill={P}>{n}</text></g>; })}
    <Note k={pop(t, cue('graphics'))} y={1350}>top-5 error · lower is better</Note></Svg>,
  transformer: ({ t, dur, cue }) => { const w = ['The', 'model', 'reads', 'it', 'all']; return <Svg t={t} dur={dur}><Year t={t} y="2017" what="“Attention Is All You Need”" />{w.map((s, i) => <g key={s}><rect x={90 + i * 185} y={1040} width={165} height={90} fill="#1b1611" stroke={P} strokeWidth={4} /><text x={172 + i * 185} y={1098} textAnchor="middle" fontFamily={F.typewriter} fontSize={36} fill={P}>{s}</text></g>)}
    {w.slice(0, 4).map((s, i) => { const k = ramp(t, cue('transformer') + i * 0.2, cue('transformer') + 0.7 + i * 0.2); return <path key={s} d={`M 912 1040 Q ${(912 + 172 + i * 185) / 2} ${640 + i * 80} ${172 + i * 185} 1040`} fill="none" stroke={A} strokeWidth={4 + (i === 1 ? 10 : i)} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} />; })}<Note k={pop(t, cue('models'))} y={1280}>attention</Note></Svg>; },
  chat: ({ t, dur, cue }) => <Svg t={t} dur={dur}><Year t={t} y="2022" what="chatbots go mainstream" />{Array.from({ length: 96 }, (_, i) => <circle key={i} cx={140 + (i % 8) * 114} cy={640 + Math.floor(i / 8) * 58} r={20} fill={A} opacity={clamp01(pop(t, 0.3 + rnd(i) * 1.8))} />)}</Svg>,
  takeaway: ({ t, dur, cue }) => <Svg t={t} dur={dur}>{['1958', '1969', '1986', '2012', '2017', '2022'].map((y, i) => <g key={y} opacity={clamp01(pop(t, 0.2 + i * 0.25))}><circle cx={300} cy={480 + i * 150} r={18} fill={i === 1 ? R : A} /><text x={380} y={505 + i * 150} fontFamily={F.serif} fontSize={90} fill={P}>{y}</text></g>)}
    <line x1={300} x2={300} y1={480} y2={lerp(480, 1230, ramp(t, 0.2, 2))} stroke={P} strokeWidth={4} /><text x={760} y={830} textAnchor="middle" fontFamily={F.serif} fontStyle="italic" fontSize={64} fill={A} opacity={clamp01(pop(t, cue('data')))}>+ data</text><text x={760} y={930} textAnchor="middle" fontFamily={F.serif} fontStyle="italic" fontSize={64} fill={A} opacity={clamp01(pop(t, cue('computing')))}>+ compute</text></Svg>,
};
const Backdrop: StyleDef['Backdrop'] = () => { useFonts(); return <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%,#2a221a,#0d0a07 75%)' }} />; };
const Overlay: NonNullable<StyleDef['Overlay']> = ({ t }) => { const s = Math.floor(t * 12); return <svg width={1080} height={1920} style={{ position: 'absolute', pointerEvents: 'none' }}>
  {Array.from({ length: 90 }, (_, i) => <circle key={i} cx={rnd(s * 97 + i) * 1080} cy={rnd(s * 131 + i + 7) * 1920} r={1 + rnd(s + i) * 2.5} fill={P} opacity={0.18} />)}{rnd(s) > 0.7 && <line x1={rnd(s + 3) * 1080} x2={rnd(s + 3) * 1080} y1={0} y2={1920} stroke={P} strokeOpacity={0.08} strokeWidth={2} />}</svg>; };
const def: StyleDef = { id: 'doc-neuralnets', title: 'The idea that nearly died', hook: { bg: 'rgba(13,10,7,0.94)', color: P, accent: A, font: F.serif }, transition: 'fade', Backdrop, Overlay, scenes,
  captions: { font: F.typewriter, size: 48, color: P, dim: '#7d705c', accent: A, y: 1530 } };
export default def;

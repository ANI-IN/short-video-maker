// "Soft storybook": flat pastel illustration where every character is a Lottie animation; a message dot travels
// between them in the order a DNS lookup really happens.
import React from 'react';
import { Lottie, LottieAnimationData } from '@remotion/lottie';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, ramp, lerp, pop, clamp01 } from '../engine';
import { book, globe, laptop, packet, server } from './lottieArt';

const INK = '#2b2d42', CORAL = '#ff7b54', BLUE = '#4361ee', TEAL = '#0f9d8a', PURPLE = '#8e5bd9';
const ROOT = server(PURPLE), TLD = server(BLUE), AUTH = server(TEAL), ASK = packet(CORAL), ANS = packet('#22b573');
const NODE = { you: [250, 1130], res: [830, 1130], root: [250, 560], tld: [540, 560], auth: [830, 560] } as const;
type K = keyof typeof NODE;
const Art: React.FC<{ d: object; x: number; y: number; s?: number; o?: number }> = ({ d, x, y, s = 250, o = 1 }) => o <= 0 ? null :
  <div style={{ position: 'absolute', left: x - s / 2, top: y - s / 2, width: s, height: s, opacity: clamp01(o), transform: `scale(${0.8 + 0.2 * clamp01(o)})` }}><Lottie animationData={d as LottieAnimationData} loop style={{ width: s, height: s }} /></div>;
const Name: React.FC<{ n: K; children: string; o?: number }> = ({ n, children, o = 1 }) => <div style={{ position: 'absolute', left: NODE[n][0] - 160, width: 320, top: NODE[n][1] + 110, textAlign: 'center', fontFamily: F.ui, fontWeight: 800, fontSize: 36, color: INK, opacity: clamp01(o) }}>{children}</div>;
const Cast: React.FC<{ on: Partial<Record<K, number>> }> = ({ on }) => <>
  {([['you', laptop, 'you'], ['res', globe, 'resolver'], ['root', ROOT, 'root'], ['tld', TLD, '.com'], ['auth', AUTH, 'name server']] as const).map(([k, d, label]) => <React.Fragment key={k}><Art d={d} x={NODE[k][0]} y={NODE[k][1]} o={on[k] ?? 0} /><Name n={k} o={on[k] ?? 0}>{label}</Name></React.Fragment>)}</>;
const Send: React.FC<{ t: number; at: number; a: K; b: K; back?: boolean }> = ({ t, at, a, b, back }) => { const k = ramp(t, at, at + 1.1); if (k <= 0 || k >= 1) return null; return <Art d={back ? ANS : ASK} x={lerp(NODE[a][0], NODE[b][0], k)} y={lerp(NODE[a][1], NODE[b][1], k) - Math.sin(k * Math.PI) * 120} s={190} />; };
const Head: React.FC<{ t: number; children: string }> = ({ t, children }) => <div style={{ position: 'absolute', left: 60, right: 60, top: 170, textAlign: 'center', fontFamily: F.ui, fontWeight: 800, fontSize: 68, lineHeight: 1.12, color: INK, opacity: ramp(t, 0.1, 0.5) }}>{children}</div>;
const Bubble: React.FC<{ k: number; y?: number; c?: string; children: string }> = ({ k, y = 830, c = INK, children }) => k <= 0 ? null : <div style={{ position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', transform: `scale(${clamp01(k)})` }}><span style={{ display: 'inline-block', background: '#fff', border: `4px solid ${c}`, borderRadius: 40, padding: '18px 34px', fontFamily: F.mono, fontSize: 40, color: INK }}>{children}</span></div>;
const all = { you: 1, res: 1, root: 1, tld: 1, auth: 1 };

const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <><Head t={t}>The domain name system</Head><Cast on={{ you: pop(t, 0.2), res: pop(t, 0.4), root: pop(t, 0.6), tld: pop(t, 0.8), auth: pop(t, 1) }} /></>,
  need: ({ t, cue }) => <><Head t={t}>Computers use numbers</Head><Art d={globe} x={540} y={740} s={440} o={pop(t, 0.2)} /><Bubble k={pop(t, cue('numbers'))} y={1060} c={BLUE}>93.184.216.34</Bubble><Bubble k={pop(t, cue('names'))} y={1200} c={CORAL}>example.com</Bubble></>,
  cache: ({ t, cue }) => <><Head t={t}>1. Check your own memory</Head><Art d={laptop} x={540} y={760} s={480} o={pop(t, 0.2)} /><Bubble k={pop(t, cue('recently'))} y={1100} c={TEAL}>saved already? done.</Bubble></>,
  resolver: ({ t, cue }) => <><Head t={t}>2. Ask a resolver</Head><Cast on={{ you: 1, res: pop(t, 0.2) }} /><Send t={t} at={cue('asks')} a="you" b="res" /><Bubble k={pop(t, cue('asks'))}>where is example.com?</Bubble></>,
  root: ({ t, cue }) => <><Head t={t}>3. Ask the root</Head><Cast on={{ you: 1, res: 1, root: pop(t, 0.2) }} /><Send t={t} at={cue('asks')} a="res" b="root" /><Send t={t} at={cue('knows')} a="root" b="res" back /><Bubble k={pop(t, cue('knows'))} c={PURPLE}>try the .com servers</Bubble></>,
  tld: ({ t, cue }) => <><Head t={t}>4. Ask .com</Head><Cast on={{ you: 1, res: 1, root: 1, tld: pop(t, 0.2) }} /><Send t={t} at={0.6} a="res" b="tld" /><Send t={t} at={cue('points')} a="tld" b="res" back /><Bubble k={pop(t, cue('points'))} c={BLUE}>ask its name server</Bubble></>,
  auth: ({ t, cue }) => <><Head t={t}>5. The real answer</Head><Cast on={{ ...all, auth: pop(t, 0.2) }} /><Send t={t} at={0.5} a="res" b="auth" /><Send t={t} at={cue('real')} a="auth" b="res" back /><Bubble k={pop(t, cue('address'))} c={TEAL}>93.184.216.34</Bubble></>,
  back: ({ t, cue }) => <><Head t={t}>6. Connect</Head><Cast on={all} /><Send t={t} at={0.4} a="res" b="you" back /><Send t={t} at={cue('connects')} a="you" b="res" /><Bubble k={pop(t, cue('fraction'))} c={CORAL}>usually under a second</Bubble></>,
  takeaway: ({ t, cue }) => <><Head t={t}>The internet’s phone book</Head><Art d={book} x={540} y={780} s={560} o={pop(t, 0.2)} /><Bubble k={pop(t, cue('saved'))} y={1140} c={TEAL}>saved answers → faster next time</Bubble></>,
};
const Backdrop: StyleDef['Backdrop'] = ({ t }) => { useFonts(); return <div style={{ position: 'absolute', inset: 0, background: '#fdf3e3' }}><svg width={1080} height={1920}>
  <circle cx={120 + Math.sin(t * 0.3) * 40} cy={420} r={260} fill="#ffe0c2" /><circle cx={980} cy={1280 + Math.cos(t * 0.25) * 40} r={320} fill="#d9ecff" /><circle cx={560 + Math.sin(t * 0.2) * 60} cy={1860} r={340} fill="#dff3e8" /></svg></div>; };
const def: StyleDef = { id: 'lottie-dns', title: 'How DNS works', hook: { bg: 'rgba(253,243,227,0.96)', color: INK, accent: CORAL, font: F.ui }, transition: 'wipe', Backdrop, scenes,
  captions: { font: F.ui, size: 54, color: '#fff', dim: '#9a9cb0', accent: '#ffd166', y: 1530, plate: INK, shadow: 'none' } };
export default def;

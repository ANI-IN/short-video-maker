// "Blender cinematic": three path-traced Cycles loops (pipeline/studio_assets/fiber_shots.py) under clean type.
// Render the loops before this film: they are read from public/studio/fiber/.
import React from 'react';
import { AbsoluteFill, Loop, OffthreadVideo, staticFile } from 'remotion';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, Word, ramp, pop, clamp01 } from '../engine';

const CY = '#4fd8ff', AM = '#ffb648', PK = '#ff6fa0';
const SHOT: Record<string, string> = { hook: 'bundle', flash: 'bundle', problem: 'core', core: 'core', angle: 'bounce', name: 'bounce', travel: 'core', boost: 'core', many: 'bundle', takeaway: 'bundle' };
const starts = (w: Word[]) => w.filter((x, i) => !i || w[i - 1].chapter !== x.chapter);

const Backdrop: StyleDef['Backdrop'] = ({ t, words }) => {
  useFonts(); const s = starts(words); let i = s.length - 1; while (i > 0 && t < s[i].s - 0.2) i--;
  const shot = SHOT[s[i].chapter]; const push = 1.02 + Math.min(0.1, Math.max(0, t - s[i].s) * 0.012);
  return <AbsoluteFill style={{ background: '#01040b' }}>
    <AbsoluteFill style={{ transform: `scale(${push})` }}>
      <Loop key={shot} durationInFrames={90}><OffthreadVideo muted src={staticFile(`studio/fiber/${shot}.mp4`)} style={{ width: 1080, height: 1920 }} /></Loop>
      {s[i].chapter === 'core' && [225, 775].map((x) => <div key={x} style={{ position: 'absolute', left: x, top: 0, width: 85, height: 1920, background: 'rgba(79,216,255,.14)', borderLeft: `3px dashed ${CY}`, borderRight: `3px dashed ${CY}`, opacity: ramp(t, s[i].s + 1.5, s[i].s + 2.5) }} />)}
    </AbsoluteFill>
    <AbsoluteFill style={{ background: 'linear-gradient(180deg,rgba(1,4,11,.95),rgba(1,4,11,0) 25%,rgba(1,4,11,0) 68%,rgba(1,4,11,.95) 82%)' }} />
  </AbsoluteFill>;
};
const Head: React.FC<{ t: number; k: string; children: string }> = ({ t, k, children }) => { const a = ramp(t, 0.1, 0.8); return <div style={{ position: 'absolute', left: 70, right: 70, top: 160, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 24}px)` }}>
  <div style={{ fontFamily: F.ui, fontSize: 28, letterSpacing: 10, color: CY }}>{k}</div><div style={{ fontFamily: F.serif, fontSize: 82, lineHeight: 1.1, color: '#fff', marginTop: 14, textShadow: '0 4px 30px #000' }}>{children}</div></div>; };
const Tag: React.FC<{ k: number; y?: number; c?: string; children: string }> = ({ k, y = 1340, c = CY, children }) => k <= 0 ? null : <div style={{ position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', opacity: clamp01(k) }}><span style={{ display: 'inline-block', padding: '18px 32px', borderRadius: 18, background: 'rgba(2,8,18,.9)', border: `2px solid ${c}`, fontFamily: F.mono, fontSize: 38, color: '#fff' }}>{children}</span></div>;
const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <Head t={t} k="FIBER OPTICS">Data as light</Head>,
  flash: ({ t, cue }) => <><Head t={t} k="THE SIGNAL">On and off, very fast</Head><Tag k={pop(t, cue('flashes'))} c={AM}>1 0 1 1 0 0 1 0</Tag></>,
  problem: ({ t, cue }) => <><Head t={t} k="THE PUZZLE">Why doesn’t it leak?</Head><Tag k={pop(t, cue('leak'))}>even around bends</Tag></>,
  core: ({ t, cue }) => <><Head t={t} k="THE BUILD">Core and cladding</Head><Tag k={pop(t, cue('core'))} y={1250} c={AM}>core: carries the light</Tag><Tag k={pop(t, cue('cladding'))} y={1360}>cladding: a different glass</Tag></>,
  angle: ({ t, cue }) => <><Head t={t} k="THE TRICK">Hit the wall at a shallow angle</Head><Tag k={pop(t, cue('reflects'))} c={AM}>100% reflects back in</Tag></>,
  name: ({ t }) => <Head t={t} k="IT HAS A NAME">Total internal reflection</Head>,
  travel: ({ t, cue }) => <><Head t={t} k="THE JOURNEY">Bounce after bounce</Head><Tag k={pop(t, cue('kilometers'))}>many kilometers</Tag></>,
  boost: ({ t, cue }) => <><Head t={t} k="LONG HAUL">It fades, so boost it</Head><Tag k={pop(t, cue('amplifiers'))} c={AM}>signal → amplifier → signal</Tag></>,
  many: ({ t, cue }) => <><Head t={t} k="MORE DATA">Many colors, one fiber</Head><Tag k={pop(t, cue('colors'))} c={PK}>each color = its own stream</Tag></>,
  takeaway: ({ t }) => <Head t={t} k="REMEMBER">Light, trapped in glass</Head>,
};
const def: StyleDef = { id: 'cinema-fiber', title: 'How fiber optics work', hook: { bg: 'rgba(1,4,11,0.82)', color: '#fff', accent: CY, font: F.serif }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.ui, size: 54, color: '#fff', dim: '#6c7c99', accent: AM, y: 1540 } };
export default def;

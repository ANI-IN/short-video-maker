// "Particle storytelling": one cloud of 14,000 points is the image being made. Noise level is the only thing that
// changes: forward process scatters it, reverse process settles it. Canvas 2D, deterministic.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, Word, W, H, ramp, lerp, pop, rnd, clamp01 } from '../engine';

const N = 14000, BOX = { x: 90, y: 470, w: 900, h: 900 };
type P = { x: number; y: number; c: [number, number, number]; nx: number; ny: number; coarse: [number, number] };
// the target picture: a sun over mountains and a lake, sampled as coloured points
const pixel = (u: number, v: number): [number, number, number] => {
  const sun = Math.hypot(u - 0.66, v - 0.3); const m1 = 0.62 - 0.3 * Math.max(0, 1 - Math.abs(u - 0.3) / 0.36), m2 = 0.64 - 0.22 * Math.max(0, 1 - Math.abs(u - 0.74) / 0.34);
  if (v > 0.68) { const r = Math.abs(u - 0.66) < 0.05 + (v - 0.68) * 0.18 && Math.sin(v * 190) > -0.1; return r ? [255, 190, 90] : [28, 60 + (v - 0.68) * 90, 130]; }
  if (v > m1) return v < m1 + 0.06 ? [236, 240, 252] : [70, 62, 120];
  if (v > m2) return [112, 82, 140];
  if (sun < 0.11) return [255, 224, 130];
  const k = v / 0.68; return [lerp(36, 250, k * k), lerp(38, 128, k * k), lerp(98, 110, k)];
};
const make = (): P[] => Array.from({ length: N }, (_, i) => {
  const u = rnd(i * 2 + 1), v = rnd(i * 2 + 2); const r = Math.sqrt(-2 * Math.log(rnd(i + 90001) + 1e-6)), a = rnd(i + 70001) * Math.PI * 2;
  const cu = (Math.floor(u * 7) + 0.5) / 7, cv = (Math.floor(v * 7) + 0.5) / 7;
  return { x: u, y: v, c: pixel(u, v), nx: r * Math.cos(a), ny: r * Math.sin(a), coarse: [cu, cv] };
});

const starts = (words: Word[]) => Object.fromEntries(words.filter((w, i) => !i || words[i - 1].chapter !== w.chapter).map((w) => [w.chapter, w.s]));
// noise level 0 (picture) .. 1 (pure noise) as a function of absolute time
const noiseAt = (t: number, words: Word[]) => {
  const s = starts(words); const end = words[words.length - 1].e;
  const seg = (a: string, b: string | null, from: number, to: number, pad = 0.4) => ramp(t, s[a] + pad, (b ? s[b] : end) - 0.4) * (to - from) + from;
  if (t < s.forward) return lerp(1, 0.55, ramp(t, 1.5, s.forward));
  if (t < s.learn) return t < s.forward + 1.2 ? lerp(0.55, 0, ramp(t, s.forward, s.forward + 1.2)) : seg('forward', 'learn', 0, 1, 1.4);
  if (t < s.reverse) return 0.5;
  if (t < s.steps) return seg('reverse', 'steps', 1, 0.62);
  if (t < s.prompt) return seg('steps', 'prompt', 0.62, 0.22);
  if (t < s.latent) return seg('prompt', 'latent', 0.22, 0.08);
  if (t < s.takeaway) return 0.06;
  return seg('takeaway', null, 0.55, 0, 0.1);
};

const Backdrop: StyleDef['Backdrop'] = ({ t, words }) => {
  useFonts(); const ref = useRef<HTMLCanvasElement>(null); const pts = useMemo(make, []);
  useLayoutEffect(() => {
    const g = ref.current!.getContext('2d')!; g.clearRect(0, 0, W, H);
    const s = starts(words); const n = noiseAt(t, words);
    const latent = s.latent ? ramp(t, s.latent + 1.6, s.latent + 2.8) * (1 - ramp(t, s.latent + 5, s.latent + 6.2)) : 0;
    const cx = BOX.x + BOX.w / 2, cy = BOX.y + BOX.h / 2;
    for (let i = 0; i < N; i++) {
      const p = pts[i];
      const coarse = clamp01((n - 0.25) * 2.2);                 // high noise: only rough shapes survive
      let x = BOX.x + lerp(p.x, p.coarse[0], coarse * 0.35) * BOX.w, y = BOX.y + lerp(p.y, p.coarse[1], coarse * 0.35) * BOX.h;
      const jit = Math.sin(t * 3 + i) * 3;
      x += (p.nx * 260 + jit) * n ** 1.6; y += (p.ny * 260 + jit) * n ** 1.6;
      if (latent) { x = lerp(x, cx + (p.x - 0.5) * 340, latent); y = lerp(y, cy + (p.y - 0.5) * 340, latent); }
      const gray = 90 + rnd(i + 5) * 150; const k = clamp01(n * 1.15) * (1 - latent);
      g.fillStyle = `rgb(${lerp(p.c[0], gray, k) | 0},${lerp(p.c[1], gray, k) | 0},${lerp(p.c[2], gray * 1.08, k) | 0})`;
      const sz = latent ? lerp(8.6, 4.4, latent) : 8.6 - n * 2.5;
      g.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    }
  });
  const n = noiseAt(t, words);
  return <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 46%, #171a2e, #07080f 70%)' }}>
    <canvas ref={ref} width={W} height={H} style={{ position: 'absolute' }} />
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #07080f 0px, #07080f 330px, rgba(7,8,15,0) 470px, rgba(7,8,15,0) 1345px, #07080f 1395px)' }} />
    <div style={{ position: 'absolute', left: 120, right: 120, top: 1410 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 27, color: '#8f97b8' }}><span>image</span><span>noise level</span><span>noise</span></div>
      <div style={{ height: 8, background: '#262a42', borderRadius: 4, marginTop: 12 }}><div style={{ width: `${n * 100}%`, height: 8, borderRadius: 4, background: 'linear-gradient(90deg,#ffd27a,#b7c0ff)' }} /></div>
    </div>
  </div>;
};

const Head: React.FC<{ t: number; kicker: string; title: React.ReactNode; at?: number }> = ({ t, kicker, title, at = 0.15 }) => { const k = ramp(t, at, at + 0.6);
  return <div style={{ position: 'absolute', left: 90, right: 90, top: 130, textAlign: 'center', opacity: k, transform: `translateY(${(1 - k) * 24}px)` }}>
    <div style={{ fontFamily: F.mono, fontSize: 28, letterSpacing: 6, color: '#ffd27a', textTransform: 'uppercase' }}>{kicker}</div>
    <div style={{ fontFamily: F.serif, fontSize: 82, lineHeight: 1.08, color: '#f4f2ff', marginTop: 18 }}>{title}</div></div>; };
const Tag: React.FC<{ k: number; y: number; children: React.ReactNode }> = ({ k, y, children }) => k <= 0 ? null :
  <div style={{ position: 'absolute', top: y, left: 0, right: 0, textAlign: 'center', opacity: Math.min(1, k) }}><span style={{ fontFamily: F.mono, fontSize: 36, color: '#fff', background: 'rgba(8,9,18,0.88)', border: '2px solid #ffd27a', borderRadius: 999, padding: '12px 30px' }}>{children}</span></div>;

const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <Head t={t} at={0} kicker="diffusion models" title="From noise to a picture" />,
  forward: ({ t, cue }) => <><Head t={t} kicker="training · forward" title="Add noise, step by step" /><Tag k={pop(t, cue('nothing'))} y={470}>nothing left but noise</Tag></>,
  learn: ({ t, cue }) => <><Head t={t} kicker="what the network learns" title="Predict the noise" />
    <Tag k={pop(t, cue('noisy'))} y={470}>noisy image in</Tag><Tag k={pop(t, cue('predict'))} y={1300}>predicted noise out</Tag></>,
  reverse: ({ t, cue }) => <><Head t={t} kicker="generating · reverse" title="Remove it, a bit at a time" /><Tag k={pop(t, cue('again', 1))} y={470}>repeat for many steps</Tag></>,
  steps: ({ t, cue }) => <><Head t={t} kicker="coarse to fine" title={t < cue('later') ? 'Rough shapes first' : 'Then the details'} /></>,
  prompt: ({ t, cue }) => <><Head t={t} kicker="guidance" title="Words steer each step" /><Tag k={pop(t, cue('prompt'))} y={470}>“sunset over a mountain lake”</Tag></>,
  latent: ({ t, cue }) => <><Head t={t} kicker="latent diffusion" title="Work small, then decode" /><Tag k={pop(t, cue('compressed'))} y={470}>compressed latent space</Tag><Tag k={pop(t, cue('decode'))} y={1300}>decoder → pixels</Tag></>,
  takeaway: ({ t, cue }) => <><Head t={t} kicker="remember this" title={<>Not a collage.<br />Denoising.</>} /><Tag k={pop(t, cue('small'))} y={470}>one small step at a time</Tag></>,
};
const def: StyleDef = { id: 'particles-diffusion', title: 'How diffusion models make images', hook: { bg: 'rgba(7,8,15,0.86)', color: '#f4f2ff', accent: '#ffd27a', font: F.serif }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.ui, size: 56, color: '#fff', dim: '#6e7596', accent: '#ffd27a', y: 1540 } };
export default def;

// Studio engine: one narrated film = timed words + a style (its own scenes, captions, transitions and backdrop).
// A scene gets local time and cue('word') so visuals land on the narration. Deterministic: everything is a function of the frame.
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';

export type Word = { cap: string; chapter: string; s: number; e: number };
export type FilmProps = { style: string; words: Word[]; duration: number; audio: string; logo?: string | null; hook?: { card: string; until: number } };
export type SceneProps = { t: number; dur: number; p: number; cue: (w: string, nth?: number) => number; words: Word[] };
export type CaptionStyle = { font: string; size: number; color: string; dim: string; accent: string; y: number; upper?: boolean; weight?: number; plate?: string; shadow?: string };
export type Transition = 'cut' | 'fade' | 'zoom' | 'slide' | 'iris' | 'wipe';
export type StyleDef = {
  id: string; title: string; captions: CaptionStyle; transition: Transition;
  Backdrop: React.FC<{ t: number; dur: number; chapter: string; words: Word[] }>;
  hook?: { bg: string; color: string; accent: string; font: string };
  Overlay?: React.FC<{ t: number; dur: number; words: Word[] }>;
  scenes: Record<string, React.FC<SceneProps>>;
};

export const W = 1080, H = 1920;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ramp = (t: number, a: number, b: number, ease: (n: number) => number = Easing.inOut(Easing.cubic)) => ease(clamp01((t - a) / Math.max(1e-4, b - a)));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const pop = (t: number, at: number, d = 0.45) => Easing.out(Easing.back(1.7))(clamp01((t - at) / d));
export const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

type Span = { chapter: string; start: number; end: number; words: Word[] };
const spans = (words: Word[], duration: number): Span[] => {
  const out: Span[] = [];
  words.forEach((w) => { const last = out[out.length - 1]; if (last && last.chapter === w.chapter) last.words.push(w); else out.push({ chapter: w.chapter, start: w.s, end: 0, words: [w] }); });
  out.forEach((s, i) => { s.start = i === 0 ? 0 : s.words[0].s - 0.18; });
  out.forEach((s, i) => { s.end = i === out.length - 1 ? duration : out[i + 1].start; });
  return out;
};

const Captions: React.FC<{ words: Word[]; t: number; c: CaptionStyle }> = ({ words, t, c }) => {
  const chunks: Word[][] = []; let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const n = words[i + 1];
    if (/[.,!?;:]$/.test(w.cap) || cur.length >= 4 || cur.map((x) => x.cap).join(' ').length > 18 || !n || n.s - w.e > 0.35) { chunks.push(cur); cur = []; }
  });
  const k = chunks.findIndex((ch, i) => t >= ch[0].s - 0.06 && t < (chunks[i + 1] ? chunks[i + 1][0].s - 0.06 : ch[ch.length - 1].e + 0.5));
  if (k < 0) return null;
  const ch = chunks[k];
  const inK = ramp(t, ch[0].s - 0.06, ch[0].s + 0.1);
  return <div style={{ position: 'absolute', left: 70, right: 70, top: c.y, display: 'flex', justifyContent: 'center', opacity: inK, transform: `translateY(${(1 - inK) * 14}px)` }}>
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 18px', padding: c.plate ? '14px 28px' : 0, borderRadius: 18, background: c.plate, fontFamily: c.font, fontWeight: c.weight ?? 800, fontSize: c.size, lineHeight: 1.14, textTransform: c.upper ? 'uppercase' : 'none', textShadow: c.shadow ?? '0 4px 18px rgba(0,0,0,.65)' }}>
      {ch.map((w, i) => <span key={i} style={{ color: t >= w.s - 0.05 && t < (ch[i + 1]?.s ?? w.e + 0.4) - 0.05 ? c.accent : t >= w.s ? c.color : c.dim, display: 'inline-block' }}>{w.cap}</span>)}
    </div>
  </div>;
};

const trans = (kind: Transition, k: number, incoming: boolean): React.CSSProperties => {
  const a = incoming ? k : 1 - k;
  if (kind === 'fade') return { opacity: a };
  if (kind === 'zoom') return { opacity: a, transform: `scale(${incoming ? lerp(0.86, 1, k) : lerp(1, 1.35, k)})`, filter: `blur(${(1 - a) * 14}px)` };
  if (kind === 'slide') return { transform: `translateY(${incoming ? (1 - k) * H : -k * H}px)` };
  if (kind === 'iris') return incoming ? { clipPath: `circle(${k * 125}% at 50% 45%)` } : {};
  if (kind === 'wipe') return incoming ? { clipPath: `inset(0 ${(1 - k) * 100}% 0 0)` } : {};
  return {};
};

// The opening promise, readable from frame 0: the film's own colours and display face over its first scene.
const Hook: React.FC<{ t: number; card: string; until: number; h: NonNullable<StyleDef['hook']> }> = ({ t, card, until, h }) => {
  if (t >= until + 0.35) return null;
  const out = ramp(t, until, until + 0.35);
  let hot = false;
  const words = card.split(' ').map((w) => { if (w.startsWith('*')) hot = true; const x = { w: w.replace(/\*/g, ''), hot }; if (w.endsWith('*') && w.length > 1) hot = false; return x; });
  return <AbsoluteFill style={{ transform: `translateY(${-out * H}px)` }}>
    <AbsoluteFill style={{ background: h.bg }} />
    <div style={{ position: 'absolute', left: 80, right: 80, top: 260, height: 1120, display: 'flex', alignContent: 'center', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '0 30px', fontFamily: h.font, fontSize: 150, lineHeight: 1.12, textAlign: 'center', transform: `scale(${1 + 0.07 * (t / until)})` }}>
      {words.map((x, i) => <span key={i} style={{ color: x.hot ? h.accent : h.color, display: 'inline-block', transform: `translateY(${(1 - ramp(t, i * 0.07 - 0.1, i * 0.07 + 0.25)) * 40}px)`, opacity: 0.35 + 0.65 * ramp(t, i * 0.07 - 0.1, i * 0.07 + 0.2) }}>{x.w}</span>)}
    </div>
    <div style={{ position: 'absolute', left: 240, top: 1400, height: 10, width: 600 * clamp01(t / until), background: h.accent, borderRadius: 5 }} />
  </AbsoluteFill>;
};

export const Film: React.FC<FilmProps & { def: StyleDef }> = ({ def, words, duration, audio, logo = 'brand/dexity.png', hook }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const t = f / fps;
  const sp = spans(words, duration);
  const i = Math.max(0, sp.findIndex((s) => t >= s.start && t < s.end));
  const D = def.transition === 'cut' ? 0 : 0.42;
  const render = (s: Span, style: React.CSSProperties) => {
    const Scene = def.scenes[s.chapter];
    const local = t - s.start;
    const cue = (w: string, nth = 1) => { let n = 0; for (const x of s.words) if (norm(x.cap).startsWith(norm(w)) && ++n === nth) return x.s - s.start; throw new Error(`cue "${w}" #${nth} not in scene ${s.chapter}`); };
    return <AbsoluteFill key={s.chapter} style={style}>{Scene ? <Scene t={local} dur={s.end - s.start} p={clamp01(local / (s.end - s.start))} cue={cue} words={s.words} /> : null}</AbsoluteFill>;
  };
  const cur = sp[i], prev = sp[i - 1];
  const k = prev && D ? ramp(t, cur.start, cur.start + D) : 1;
  return <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
    <def.Backdrop t={t} dur={duration} chapter={cur.chapter} words={words} />
    {k < 1 && prev ? render(prev, trans(def.transition, k, false)) : null}
    {render(cur, k < 1 ? trans(def.transition, k, true) : {})}
    {def.Overlay ? <def.Overlay t={t} dur={duration} words={words} /> : null}
    {hook && def.hook ? <Hook t={t} card={hook.card} until={hook.until} h={def.hook} /> : null}
    <Captions words={words} t={t} c={def.captions} />
    {logo ? <Img src={staticFile(logo)} style={{ position: 'absolute', right: 30, bottom: 16, height: 42, background: '#fff', padding: '6px 10px', borderRadius: 8 }} /> : null}
    <AbsoluteFill style={{ background: '#000', opacity: interpolate(t, [duration - 0.5, duration], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }} />
    {audio ? <Audio src={staticFile(audio)} /> : null}
  </AbsoluteFill>;
};

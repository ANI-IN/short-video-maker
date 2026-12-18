// "Kinetic type": the words are the picture. A GSAP timeline per scene, seeked from the frame (deterministic),
// on hard colour blocks that change per chapter. No icons, no cards: scale, masks and collisions of type.
import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, pop, ramp, lerp } from '../engine';

const INK = '#101010', PAPER = '#f2ede2', ORANGE = '#ff4d14', BLUE = '#2233ff', LIME = '#d7ff3f';
const BG: Record<string, [string, string]> = { hook: [INK, PAPER], rules: [PAPER, INK], llm: [BLUE, PAPER], tools: [ORANGE, INK], loop: [INK, LIME], memory: [PAPER, BLUE], teams: [LIME, INK], takeaway: [INK, PAPER] };
const HEAVY = F.impact;

const useTl = (t: number, build: (tl: gsap.core.Timeline, q: (s: string) => Element[]) => void) => {
  const ref = useRef<HTMLDivElement>(null); const tl = useRef<gsap.core.Timeline | null>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    if (!tl.current) { const q = gsap.utils.selector(ref.current); tl.current = gsap.timeline({ paused: true }); build(tl.current, q as any); }
    tl.current.seek(t, false);
  });
  return ref;
};
const slam = (tl: gsap.core.Timeline, el: Element[], at: number, from: gsap.TweenVars = { scale: 2.6, opacity: 0 }) =>
  tl.fromTo(el, from, { scale: 1, opacity: 1, x: 0, y: 0, rotation: 0, duration: 0.42, ease: 'expo.out' }, Math.max(0, at - 0.06));

const Big: React.FC<{ id: string; y: number; size: number; color: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ id, y, size, color, children, style }) =>
  <div className={id} style={{ position: 'absolute', left: 40, right: 40, top: y, textAlign: 'center', fontFamily: HEAVY, fontSize: size, lineHeight: 0.98, color, textTransform: 'uppercase', whiteSpace: 'nowrap', opacity: 0, ...style }}>{children}</div>;
const Small: React.FC<{ y: number; color: string; k: number; children: React.ReactNode }> = ({ y, color, k, children }) =>
  <div style={{ position: 'absolute', left: 80, right: 80, top: y, textAlign: 'center', fontFamily: F.mono, fontSize: 40, lineHeight: 1.35, color, opacity: Math.min(1, Math.max(0, k)) }}>{children}</div>;

// keep the composition optically centred at every moment: it starts lower while only the headline is up, then
// settles to its final position as the rest of the lines arrive
const Mid: React.FC<{ t: number; at: number; from: number; to?: number; children: React.ReactNode }> = ({ t, at, from, to = 0, children }) =>
  <div style={{ position: 'absolute', inset: 0, transform: `translateY(${lerp(from, to, ramp(t, at - 0.45, at + 0.15))}px)` }}>{children}</div>;

const scenes: StyleDef['scenes'] = {
  hook: ({ t, cue }: SceneProps) => {
    const r = useTl(t, (tl, q) => { slam(tl, q('.a'), cue('chatbots')); slam(tl, q('.b'), cue('talk')); slam(tl, q('.c'), cue('agents'), { x: -900, opacity: 0 }); slam(tl, q('.d'), cue('do'), { scale: 4, opacity: 0, rotation: -12 }); });
    return <Mid t={t} at={cue('agents')} from={250} to={-40}><div ref={r}><Big id="a" y={330} size={180} color={PAPER}>Chatbots</Big><Big id="b" y={510} size={330} color={PAPER}>talk.</Big><Big id="c" y={880} size={220} color={ORANGE}>Agents</Big><Big id="d" y={1100} size={390} color={ORANGE}>do.</Big></div></Mid>;
  },
  rules: ({ t, cue }) => {
    const r = useTl(t, (tl, q) => { slam(tl, q('.a'), cue('rules')); slam(tl, q('.b'), cue('type'), { x: -700, opacity: 0 }); slam(tl, q('.c'), cue('reply'), { x: 700, opacity: 0 }); slam(tl, q('.d'), cue('stuck'), { y: -900, opacity: 0 });
      tl.to(q('.d'), { x: 14, duration: 0.05, yoyo: true, repeat: 9 }, cue('stuck') + 0.4); });
    return <Mid t={t} at={cue('type')} from={400} to={50}><div ref={r}><Big id="a" y={260} size={310} color={INK}>Rules</Big><Big id="b" y={660} size={150} color={BLUE}>IF “hi”</Big><Big id="c" y={850} size={150} color={ORANGE}>THEN “hello!”</Big><Big id="d" y={1110} size={240} color={INK} style={{ textDecoration: 'line-through' }}>Stuck.</Big></div></Mid>;
  },
  llm: ({ t, cue }) => {
    const line = 'almost anything almost anything almost anything';
    const r = useTl(t, (tl, q) => { slam(tl, q('.a'), cue('large')); slam(tl, q('.b'), cue('language'), { y: 500, opacity: 0 }); slam(tl, q('.c'), cue('models')); slam(tl, q('.z'), cue('text'), { scale: 3, opacity: 0 }); });
    const a = cue('answer');
    return <Mid t={t} at={cue('answer')} from={290} to={20}><div ref={r}><Big id="a" y={240} size={220} color={PAPER}>Large</Big><Big id="b" y={460} size={180} color={PAPER}>Language</Big><Big id="c" y={650} size={240} color={LIME}>Models</Big>
      {[0, 1, 2].map((i) => <div key={i} style={{ position: 'absolute', top: 960 + i * 84, left: i % 2 ? -1100 + (t - a) * 230 : -(t - a) * 230, whiteSpace: 'nowrap', fontFamily: HEAVY, fontSize: 76, color: PAPER, opacity: 0.45 * ramp(t, a, a + 0.3), textTransform: 'uppercase' }}>{line} {line}</div>)}
      <Big id="z" y={1240} size={170} color={ORANGE}>…only text</Big></div></Mid>;
  },
  tools: ({ t, cue }) => {
    const r = useTl(t, (tl, q) => { slam(tl, q('.a'), 0.12); slam(tl, q('.b'), cue('asks'), { x: -900, opacity: 0 }); slam(tl, q('.c'), cue('runs'), { x: 900, opacity: 0 }); slam(tl, q('.d'), cue('back'), { y: 700, opacity: 0 }); });
    return <Mid t={t} at={cue('asks')} from={340} to={30}><div ref={r}><Big id="a" y={250} size={380} color={INK}>Tools</Big>
      <Big id="b" y={720} size={118} color={PAPER}>model: “search”</Big><Big id="c" y={930} size={118} color={INK}>your code: runs it</Big><Big id="d" y={1140} size={118} color={PAPER}>result → model</Big>
      <Small y={1330} color={INK} k={pop(t, cue('back') + 0.5)}>the model asks. your program acts.</Small></div></Mid>;
  },
  loop: ({ t, cue }) => {
    const words = ['THINK', 'ACT', 'CHECK', 'REPEAT']; const at = ['think', 'act', 'check', 'repeat'].map((w) => cue(w));
    const r = useTl(t, (tl, q) => { words.forEach((_, i) => slam(tl, q(`.w${i}`), at[i])); slam(tl, q('.z'), cue('agent'), { scale: 3, opacity: 0 }); slam(tl, q('.l'), 0.12); tl.to(q('.l'), { opacity: 0, scale: 0.5, duration: 0.2 }, Math.max(0.6, at[0] - 0.2)); });
    const spin = Math.max(0, t - at[3]) * 70;
    return <Mid t={t} at={cue('think')} from={70} to={70}><div ref={r}>
      <div style={{ position: 'absolute', left: 90, top: 330, width: 900, height: 900, transform: `rotate(${spin}deg)` }}>
        <svg width={900} height={900}><circle cx={450} cy={450} r={350} fill="none" stroke={LIME} strokeWidth={10} strokeDasharray={`${2199 * ramp(t, at[0], at[3] + 0.4)} 2199`} transform="rotate(-90 450 450)" /></svg></div>
      {words.map((w, i) => { const a = -Math.PI / 2 + i * Math.PI / 2; return <div key={w} className={`w${i}`} style={{ position: 'absolute', left: 540 + Math.cos(a) * 350 - 200, width: 400, top: 780 + Math.sin(a) * 350 - 55, textAlign: 'center', fontFamily: HEAVY, fontSize: 100, color: INK, opacity: 0 }}><span style={{ background: LIME, padding: '0 20px' }}>{w}</span></div>; })}
      <Big id="l" y={640} size={380} color={LIME}>Loop</Big><Big id="z" y={720} size={130} color={PAPER}>Agent</Big><Small y={1310} color={PAPER} k={pop(t, cue('agent') + 0.3)}>it keeps going until the goal is met<br />(or it hits a limit you set)</Small></div></Mid>;
  },
  memory: ({ t, cue }) => {
    const notes = ['goal: book a venue', 'tried: 3 sites', 'budget: fixed', 'next: compare prices'];
    const r = useTl(t, (tl, q) => { slam(tl, q('.a'), cue('memory')); notes.forEach((_, i) => slam(tl, q(`.n${i}`), cue('notes') - 0.4 + i * 0.28, { x: i % 2 ? 800 : -800, opacity: 0 })); });
    return <Mid t={t} at={cue('notes') - 0.3} from={400} to={60}><div ref={r}><Big id="a" y={300} size={270} color={BLUE}>Memory</Big>
      {notes.map((n, i) => <div key={n} className={`n${i}`} style={{ position: 'absolute', left: 120, right: 120, top: 700 + i * 150, padding: '26px 36px', background: i % 2 ? BLUE : INK, color: PAPER, fontFamily: F.mono, fontSize: 46, opacity: 0 }}>{n}</div>)}</div></Mid>;
  },
  teams: ({ t, cue }) => {
    const roles = [['PLAN', 'plans'], ['RESEARCH', 'research'], ['WRITE', 'write'], ['REVIEW', 'review']];
    const r = useTl(t, (tl, q) => { slam(tl, q('.a'), cue('teams')); roles.forEach(([, w], i) => slam(tl, q(`.r${i}`), cue(w), { y: 600, opacity: 0 })); });
    return <Mid t={t} at={cue('plans')} from={400} to={30}><div ref={r}><Big id="a" y={260} size={330} color={INK}>Teams</Big>
      {roles.map(([n], i) => <div key={n} className={`r${i}`} style={{ position: 'absolute', left: 60, right: 60, top: 700 + i * 175, height: 160, background: i % 2 ? ORANGE : INK, color: PAPER, fontFamily: HEAVY, fontSize: 108, lineHeight: '160px', textAlign: 'center', opacity: 0 }}>{n}</div>)}</div></Mid>;
  },
  takeaway: ({ t, cue }) => {
    const r = useTl(t, (tl, q) => { slam(tl, q('.a'), cue('brain') - 0.5); slam(tl, q('.b'), cue('loop'), { x: -900, opacity: 0 }); slam(tl, q('.c'), cue('person'), { scale: 3, opacity: 0 }); });
    return <Mid t={t} at={cue('person')} from={230} to={30}><div ref={r}><Big id="a" y={300} size={135} color={PAPER}>Model = brain</Big><Big id="b" y={540} size={135} color={LIME}>Loop = work</Big>
      <Big id="c" y={850} size={230} color={ORANGE} style={{ whiteSpace: 'normal' }}>You still check.</Big></div></Mid>;
  },
};

const Backdrop: StyleDef['Backdrop'] = ({ chapter, t }) => {
  useFonts(); const [bg, fg] = BG[chapter] ?? [INK, PAPER];
  return <div style={{ position: 'absolute', inset: 0, background: bg }}>
    <div style={{ position: 'absolute', left: 60, top: 110, fontFamily: F.mono, fontSize: 28, letterSpacing: 6, color: fg, opacity: 0.6 }}>FROM CHATBOTS TO AGENTS</div>
    <div style={{ position: 'absolute', left: 60, top: 160, height: 6, width: 960 * Math.min(1, t / 62), background: fg, opacity: 0.5 }} />
  </div>;
};
const def: StyleDef = { id: 'kinetic-agents', title: 'From chatbots to agents', hook: { bg: '#101010', color: '#f2ede2', accent: '#ff4d14', font: F.impact }, transition: 'slide', Backdrop, scenes,
  captions: { font: F.ui, size: 56, color: '#fff', dim: '#b9b9b9', accent: '#ffd21f', y: 1530, plate: 'rgba(12,12,12,0.92)', shadow: 'none' } };
export default def;

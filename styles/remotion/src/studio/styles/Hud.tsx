// "Futuristic HUD": a training console. The maze, every episode and every value on screen come from a real
// tabular Q-learning run (seeded), computed here; nothing is animated by hand.
import React from 'react';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, Word, ramp, pop, rnd, clamp01 } from '../engine';

const N = 7, C = '#29e7ff', G = '#7dffb0', M = '#ff4fd8';
const MAZE = ['S..#...', '.#.#.#.', '.#...#.', '.####..', '...#..#', '##...#.', '...#..G'];
const wall = (r: number, c: number) => r < 0 || c < 0 || r >= N || c >= N || MAZE[r][c] === '#';
const D = [[-1, 0], [1, 0], [0, -1], [0, 1]];
type Ep = { path: number[]; q: Float32Array };
const train = (): Ep[] => {
  const q = new Float32Array(N * N * 4); const eps: Ep[] = []; let seed = 1; const R = () => rnd(seed++);
  for (let e = 0; e < 400; e++) {
    let s = 0; const path = [0]; const explore = Math.max(0.05, 1 - e / 120);
    for (let k = 0; k < 5000 && s !== N * N - 1; k++) {
      const best = [0, 1, 2, 3].reduce((b, a) => (q[s * 4 + a] > q[s * 4 + b] || (q[s * 4 + a] === q[s * 4 + b] && R() < 0.5) ? a : b), 0);
      const a = R() < explore ? Math.floor(R() * 4) : best;
      const r = Math.floor(s / N) + D[a][0], c = (s % N) + D[a][1]; const s2 = wall(r, c) ? s : r * N + c;
      const goal = s2 === N * N - 1; const next = goal ? 0 : Math.max(q[s2 * 4], q[s2 * 4 + 1], q[s2 * 4 + 2], q[s2 * 4 + 3]);
      q[s * 4 + a] += 0.6 * ((goal ? 1 : 0) + 0.93 * next - q[s * 4 + a]); s = s2; path.push(s);
    }
    eps.push({ path, q: q.slice() });
  }
  return eps;
};
const RUN = train();
const greedy = (q: Float32Array) => { const p = [0]; let s = 0; for (let k = 0; k < 40 && s !== N * N - 1; k++) { let b = -1, bs = s; D.forEach((d, a) => { const r = Math.floor(s / N) + d[0], c = (s % N) + d[1]; if (!wall(r, c) && q[s * 4 + a] > b) { b = q[s * 4 + a]; bs = r * N + c; } }); s = bs; p.push(s); } return p; };
const starts = (w: Word[]) => Object.fromEntries(w.filter((x, i) => !i || w[i - 1].chapter !== x.chapter).map((x) => [x.chapter, x.s]));
const X = 120, Y = 480, S = 120;
const xy = (s: number) => [X + (s % N) * S + S / 2, Y + Math.floor(s / N) * S + S / 2];

const Backdrop: StyleDef['Backdrop'] = ({ t, words }) => {
  useFonts(); const a = starts(words);
  let ep = 0, step = 0, mode: 'walk' | 'final' = 'walk';
  if (t < a.random) { ep = 0; step = 0; }
  else if (t < a.reward) { ep = 0; step = Math.floor((t - a.random) * 9); }
  else if (t < a.value) { ep = 0; step = 1e6; }
  else if (t < a.spread) ep = 1 + Math.floor(ramp(t, a.value, a.spread) * 4);
  else if (t < a.explore) ep = 5 + Math.floor(ramp(t, a.spread, a.explore, (k) => k) * 90);
  else if (t < a.trained) ep = 95 + Math.floor(ramp(t, a.explore, a.trained, (k) => k) * 300);
  else { mode = 'final'; ep = 399; }
  if (t >= a.value) step = Math.floor(t * 26);
  const e = RUN[Math.min(ep, RUN.length - 1)];
  const path = mode === 'final' ? greedy(e.q) : e.path;
  const i = mode === 'final' ? Math.min(path.length - 1, Math.floor(((t - a.trained) * 7) % (path.length + 5))) : t < a.value ? Math.min(path.length - 1, step) : step % path.length;
  const V = (s: number) => t < a.value ? 0 : Math.max(e.q[s * 4], e.q[s * 4 + 1], e.q[s * 4 + 2], e.q[s * 4 + 3]);
  const [ax, ay] = xy(path[Math.max(0, i)]);
  return <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 42%,#0b2033,#02060c 70%)' }}>
    <svg width={1080} height={1920}>
      {Array.from({ length: 16 }, (_, k) => <line key={k} x1={0} x2={1080} y1={((k * 130 + t * 40) % 2080) - 80} y2={((k * 130 + t * 40) % 2080) - 80} stroke={C} opacity={0.06} />)}
      {[[70, 430, 1, 1], [1010, 430, -1, 1], [70, 1370, 1, -1], [1010, 1370, -1, -1]].map(([x, y, dx, dy], k) => <path key={k} d={`M ${x + 70 * dx} ${y} H ${x} V ${y + 70 * dy}`} fill="none" stroke={C} strokeWidth={5} />)}
      {Array.from({ length: N * N }, (_, s) => { const r = Math.floor(s / N), c = s % N; const w = wall(r, c); const v = V(s); const [x, y] = xy(s);
        return <g key={s}><rect x={x - S / 2 + 4} y={y - S / 2 + 4} width={S - 8} height={S - 8} rx={10} fill={w ? '#173049' : v > 0.001 ? `rgba(125,255,176,${0.1 + v * 0.55})` : 'rgba(41,231,255,.05)'} stroke={w ? '#2c5578' : C} strokeOpacity={w ? 1 : 0.35} strokeWidth={2} />
          {!w && v > 0.05 && <text x={x} y={y + 40} textAnchor="middle" fontFamily={F.mono} fontSize={22} fill="#fff" opacity={0.85}>{v.toFixed(2)}</text>}</g>; })}
      <g transform={`translate(${xy(N * N - 1).join(' ')})`}><circle r={30 + Math.sin(t * 5) * 6} fill="none" stroke={M} strokeWidth={6} /><circle r={12} fill={M} /></g>
      {path.slice(Math.max(0, i - 7), i + 1).map((s, k, arr) => <circle key={k} cx={xy(s)[0]} cy={xy(s)[1]} r={8 + k * 2} fill={C} opacity={(k + 1) / arr.length * 0.35} />)}
      <circle cx={ax} cy={ay} r={28} fill={C} /><circle cx={ax} cy={ay} r={44} fill="none" stroke={C} strokeWidth={3} opacity={0.6} />
    </svg>
    <div style={{ position: 'absolute', left: 90, right: 90, top: 1390, display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 34, color: C }}>
      <span>attempt {t < a.random ? 0 : Math.min(ep + 1, 400)}</span><span style={{ color: G }}>{mode === 'final' ? `path: ${path.length - 1} moves` : t >= a.reward ? `try took ${e.path.length - 1} moves` : 'searching…'}</span></div>
  </div>;
};
const Head: React.FC<{ t: number; k: string; children: string }> = ({ t, k, children }) => <div style={{ position: 'absolute', left: 60, right: 60, top: 160, textAlign: 'center', opacity: ramp(t, 0.1, 0.5) }}>
  <div style={{ fontFamily: F.mono, fontSize: 30, letterSpacing: 8, color: C }}>▸ {k}</div><div style={{ fontFamily: F.ui, fontWeight: 800, fontSize: 68, color: '#fff', marginTop: 16, textShadow: `0 0 24px ${C}55` }}>{children}</div></div>;
const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <Head t={t} k="TRAINING">Reinforcement learning</Head>,
  world: ({ t }) => <Head t={t} k="ENVIRONMENT">A maze and a reward</Head>,
  random: ({ t }) => <Head t={t} k="ATTEMPT 1">Pure wandering</Head>,
  reward: ({ t, cue }) => <><Head t={t} k="SIGNAL">Goal reached</Head><div style={{ position: 'absolute', left: 0, right: 0, top: 820, textAlign: 'center', fontFamily: F.mono, fontSize: 110, color: M, textShadow: '0 4px 24px #000', opacity: clamp01(pop(t, cue('reward'))) }}>+1</div></>,
  value: ({ t }) => <Head t={t} k="UPDATE">Credit the last step</Head>,
  spread: ({ t }) => <Head t={t} k="LEARNING">Value flows backward</Head>,
  explore: ({ t }) => <Head t={t} k="EXPLORE">Sometimes try at random</Head>,
  trained: ({ t }) => <Head t={t} k="TRAINED">Follow the values</Head>,
  takeaway: ({ t }) => <Head t={t} k="THE LOOP">Act. Feedback. Update.</Head>,
};
const def: StyleDef = { id: 'hud-qlearning', title: 'An agent learns a maze', hook: { bg: 'rgba(2,6,12,0.93)', color: '#fff', accent: C, font: F.ui }, transition: 'zoom', Backdrop, scenes,
  captions: { font: F.ui, size: 54, color: '#fff', dim: '#5f7a93', accent: G, y: 1540 } };
export default def;

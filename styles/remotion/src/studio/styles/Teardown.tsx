// "3D teardown": one machine, one continuous camera that travels up through it while the narration names each part.
// Backdrop = the 3D machine (never cuts); scenes = 2D engineering labels that land on the spoken words.
import React, { useMemo } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, Word, W, H, ramp, lerp, pop, rnd } from '../engine';

const CY = '#3fe0ff', AM = '#ffb648', PK = '#ff6f9f', NAVY = '#050b16';
const SENT = ['The', 'cat', 'sat', 'on', 'the'];
const IDS = ['464', '3797', '3332', '319', '262'];

// ---------- camera: a keyframe per chapter [targetY, distance, azimuth, elevation]
const KEYS: Record<string, [number, number, number, number]> = {
  hook: [9, 34, 0.55, 0.12], tokens: [0.2, 17, -0.14, 0.22], embed: [2.7, 18, 0.26, 0.16], attention: [6.4, 18, 0.0, 0.3],
  mlp: [9.7, 18, -0.28, 0.2], stack: [13, 25, 0.62, 0.16], logits: [18.6, 23, -0.2, 0.34], sample: [20, 17, 0.1, 0.16], loop: [9.5, 38, -0.6, 0.14],
};
const starts = (words: Word[]) => { const m: [string, number][] = []; words.forEach((w) => { if (!m.length || m[m.length - 1][0] !== w.chapter) m.push([w.chapter, m.length ? w.s - 0.18 : 0]); }); return m; };

const Rig: React.FC<{ t: number; words: Word[] }> = ({ t, words }) => {
  const { camera } = useThree();
  const s = starts(words);
  let v = KEYS[s[0][0]];
  for (let i = 1; i < s.length; i++) { const k = ramp(t, s[i][1] - 0.35, s[i][1] + 1.15); if (k > 0) { const to = KEYS[s[i][0]]; v = [0, 1, 2, 3].map((j) => lerp(v[j], to[j], k)) as any; } }
  const [ty, d, az0, el] = v;
  const az = az0 + Math.sin(t * 0.23) * 0.07 + t * 0.004;
  camera.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
  camera.lookAt(0, ty - d * 0.06, 0);
  camera.updateProjectionMatrix();
  return null;
};

const label = (text: string, color = '#eaf6ff', bg = 'rgba(8,20,36,0.92)', border = CY) => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 320, 160); g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(5, 5, 310, 150);
  g.fillStyle = color; g.font = `700 ${text.length > 5 ? 62 : 82}px Menlo, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 160, 84);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
};

const Plate: React.FC<{ y: number; w?: number; dpt?: number; color?: string; op?: number }> = ({ y, w = 7, dpt = 3.4, color = CY, op = 0.1 }) => {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.16, dpt)), [w, dpt]);
  return <group position={[0, y, 0]}>
    <mesh><boxGeometry args={[w, 0.16, dpt]} /><meshPhysicalMaterial color={color} transparent opacity={op} roughness={0.25} metalness={0.2} depthWrite={false} /></mesh>
    <lineSegments geometry={edges}><lineBasicMaterial color={color} transparent opacity={0.65} /></lineSegments>
  </group>;
};

const Arc: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; h: number; k: number; r: number; color: string; t: number }> = ({ a, b, h, k, r, color, t }) => {
  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, h, 0.2)), b), [a, b, h]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 40, r, 8), [curve, r]);
  if (k <= 0) return null;
  geo.setDrawRange(0, Math.floor(k * 40) * 8 * 6);
  const p = curve.getPoint((t * 0.55) % 1);
  return <group><mesh geometry={geo}><meshBasicMaterial color={color} /></mesh>
    {k >= 1 ? <mesh position={p}><sphereGeometry args={[r * 2.4, 12, 12]} /><meshBasicMaterial color="#ffffff" /></mesh> : null}</group>;
};

const X = [-2.6, -1.3, 0, 1.3, 2.6];

const Machine: React.FC<{ t: number; words: Word[] }> = ({ t, words }) => {
  const toks = useMemo(() => SENT.map((s) => label(s)), []);
  const ids = useMemo(() => IDS.map((s) => label(s, AM, 'rgba(36,22,6,0.95)', AM)), []);
  const probs = useMemo(() => ['mat', 'sofa', 'floor', 'roof', 'dog'].map((s) => label(s, '#fff', 'rgba(30,8,20,0.95)', PK)), []);
  const st = useMemo(() => Object.fromEntries(starts(words)), [words]);
  const word = (ch: string, w: string, d = 0) => (words.find((x) => x.chapter === ch && x.cap.toLowerCase().startsWith(w))?.s ?? (st as any)[ch] ?? 1e9) + d;
  const num = word('tokens', 'number', -0.2);
  const eb = (st as any).embed ?? 1e9, at = word('attention', 'looks'), ml = word('mlp', 'network', -0.4), sk = (st as any).stack ?? 1e9, lg = word('logits', 'score'), sm = word('sample', 'probabilities', -0.3), pick = word('sample', 'picks'), lp = (st as any).loop ?? 1e9;
  const P = [0.46, 0.22, 0.15, 0.1, 0.07];
  return <group>
    {/* 0: tokens */}
    <Plate y={-0.75} />
    {SENT.map((_, i) => { const k = pop(t, word('tokens', 'chopped') + i * 0.12) || (t < (st as any).tokens ? 1 : 0); const flip = ramp(t, num + i * 0.1, num + i * 0.1 + 0.5);
      return <mesh key={i} position={[X[i] * lerp(0.93, 1, k), 0.05 + Math.sin(t * 1.4 + i) * 0.04, 0]} rotation={[flip * Math.PI * 2, 0, 0]} scale={0.6 + 0.4 * k}>
        <boxGeometry args={[1.08, 0.66, 0.42]} />{[0, 1, 2, 3, 4, 5].map((m) => <meshBasicMaterial key={m} attach={`material-${m}`} color={m === 4 ? '#fff' : '#0e2a44'} map={m === 4 ? (flip > 0.5 ? ids[i] : toks[i]) : null} />)}</mesh>; })}
    {/* 1: embeddings: a column of values per token, position added as a coloured tick */}
    <Plate y={1.5} color={AM} />
    {SENT.map((_, i) => Array.from({ length: 9 }, (_, j) => { const k = ramp(t, eb + 0.3 + i * 0.12 + j * 0.05, eb + 0.9 + i * 0.12 + j * 0.05); const v = 0.25 + rnd(i * 31 + j) * 0.75;
      return <mesh key={`${i}-${j}`} position={[X[i] + (j % 3 - 1) * 0.24, 1.6 + (v * 1.7 * k) / 2, (Math.floor(j / 3) - 1) * 0.24]}><boxGeometry args={[0.2, Math.max(0.02, v * 1.7 * k), 0.2]} /><meshStandardMaterial color={new THREE.Color().setHSL(0.09 + v * 0.05, 0.9, 0.3 + v * 0.3)} emissive="#5a3300" roughness={0.35} metalness={0.4} /></mesh>; }))}
    {SENT.map((_, i) => { const k = ramp(t, word('embed', 'position') + i * 0.13, word('embed', 'position') + i * 0.13 + 0.45);
      return k > 0 ? <mesh key={i} position={[X[i], 3.7 - (1 - k) * -1.2, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.42, 0.035, 8, 40]} /><meshBasicMaterial color={CY} transparent opacity={k} /></mesh> : null; })}
    {/* 2: attention */}
    <Plate y={4.6} />
    {SENT.map((_, i) => <mesh key={i} position={[X[i], 5.25, 0]}><sphereGeometry args={[0.34, 32, 32]} /><meshStandardMaterial color={i === 4 ? PK : '#1c6b8f'} emissive={i === 4 ? '#801f45' : '#0a3346'} roughness={0.2} metalness={0.6} /></mesh>)}
    {[[1, 0.11], [2, 0.075], [3, 0.045], [0, 0.025]].map(([j, r], n) => <Arc key={j} a={new THREE.Vector3(X[4], 5.45, 0)} b={new THREE.Vector3(X[j], 5.45, 0)} h={1.4 + (4 - j) * 0.55} k={ramp(t, at + n * 0.35, at + n * 0.35 + 0.8)} r={r} color={n === 0 ? AM : CY} t={t + n * 0.3} />)}
    {/* 3: feed-forward network */}
    <Plate y={8.4} color={PK} />
    {[0, 1, 2].map((layer) => Array.from({ length: layer === 1 ? 9 : 5 }, (_, i) => { const x = (i - (layer === 1 ? 4 : 2)) * (layer === 1 ? 0.72 : 1.3), y = 8.9 + layer * 0.85;
      const lit = Math.max(0, Math.sin((t - ml) * 5 - layer * 1.4 - i * 0.15)) * (t > ml ? 1 : 0);
      return <group key={`${layer}-${i}`}><mesh position={[x, y, 0]}><sphereGeometry args={[0.17, 16, 16]} /><meshStandardMaterial color="#7a2c52" emissive={PK} emissiveIntensity={0.15 + lit * 1.6} /></mesh>
        {layer < 2 ? Array.from({ length: layer === 0 ? 9 : 5 }, (_, j) => { const x2 = (j - (layer === 0 ? 4 : 2)) * (layer === 0 ? 0.72 : 1.3); const dx = x2 - x, dy = 0.85, len = Math.hypot(dx, dy);
          return <mesh key={j} position={[x + dx / 2, y + dy / 2, 0]} rotation={[0, 0, Math.atan2(dy, dx) - Math.PI / 2]}><cylinderGeometry args={[0.008, 0.008, len, 5]} /><meshBasicMaterial color={PK} transparent opacity={0.18 + lit * 0.25} /></mesh>; }) : null}</group>; }))}
    {/* 4: the block repeats */}
    {Array.from({ length: 12 }, (_, i) => { const k = pop(t, sk + 0.25 + i * 0.16, 0.6); return k > 0 ? <group key={i} scale={[k, 1, k]}><Plate y={11.6 + i * 0.46} w={6.4} dpt={3} color={i % 2 ? CY : PK} op={0.16} /></group> : null; })}
    {t > sk ? <mesh position={[0, 11.4 + ((t - sk) * 2.6) % 5.8, 0]}><boxGeometry args={[6.5, 0.07, 3.1]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.5} /></mesh> : null}
    {/* 5: a score for every vocabulary token */}
    <Plate y={17.4} w={8} dpt={5} color={AM} />
    {Array.from({ length: 26 * 12 }, (_, n) => { const i = n % 26, j = Math.floor(n / 26); const hi = (i === 12 && j === 5) || (i === 8 && j === 7) || (i === 17 && j === 4) || (i === 14 && j === 8) || (i === 6 && j === 3);
      const v = hi ? 1 : rnd(n + 7) ** 3 * 0.5; const k = ramp(t, lg + rnd(n) * 0.9, lg + rnd(n) * 0.9 + 0.5) * (t > sm + 0.4 ? lerp(1, hi ? 1 : 0.12, ramp(t, sm + 0.4, sm + 1.4)) : 1);
      return <mesh key={n} position={[(i - 12.5) * 0.29, 17.5 + Math.max(0.01, v * 1.5 * k) / 2, (j - 5.5) * 0.38]}><boxGeometry args={[0.2, Math.max(0.01, v * 1.5 * k), 0.26]} /><meshStandardMaterial color={hi ? AM : '#155a78'} emissive={hi ? '#a85c00' : '#062636'} roughness={0.35} /></mesh>; })}
    {/* 6: probabilities, then the pick */}
    {probs.map((tx, i) => { const k = pop(t, sm + i * 0.14); const chosen = i === 0 ? ramp(t, pick, pick + 0.6) : 0;
      if (k <= 0) return null; const x = (i - 2) * 1.12;
      return <group key={i}><mesh position={[x, 19.5 + (P[i] * 3.6 * Math.min(1, k)) / 2, 1.2]}><boxGeometry args={[0.7, Math.max(0.03, P[i] * 3.6 * Math.min(1, k)), 0.5]} /><meshStandardMaterial color={i === 0 ? PK : '#40617a'} emissive={i === 0 ? '#8a1c46' : '#0c1c2a'} emissiveIntensity={1 + chosen} /></mesh>
        <mesh position={[x * (1 - chosen), 19.1 + chosen * 2.9, 1.3 + chosen * 0.6]} scale={1 + chosen * 0.5}><planeGeometry args={[0.95, 0.48]} /><meshBasicMaterial map={tx} transparent opacity={k > 0.99 ? 1 : k} /></mesh></group>; })}
    {/* 7: the loop: the new token travels back to the input */}
    {t > lp ? Array.from({ length: 34 }, (_, i) => { const u = ((t - lp) * 0.32 - i * 0.012); if (u < 0) return null; const k = u % 1; const y = lerp(21, 0, k);
      return <mesh key={i} position={[4.6 * Math.sin(Math.PI * k) + 0.2, y, 0.5]}><sphereGeometry args={[0.2 * (1 - i / 40), 12, 12]} /><meshBasicMaterial color={AM} transparent opacity={1 - i / 34} /></mesh>; }) : null}
  </group>;
};

const Backdrop: StyleDef['Backdrop'] = ({ t, words }) => {
  useFonts(); const { width, height } = useVideoConfig(); const f = useCurrentFrame();
  return <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% 38%, #10294a 0%, ${NAVY} 62%, #02050b 100%)` }}>
    <div style={{ position: 'absolute', inset: -100, opacity: 0.16, backgroundImage: `linear-gradient(${CY}33 1px, transparent 1px), linear-gradient(90deg, ${CY}33 1px, transparent 1px)`, backgroundSize: '90px 90px', transform: `translateY(${(f * 0.35) % 90}px)` }} />
    <ThreeCanvas width={width} height={height} camera={{ fov: 38, near: 0.1, far: 200 }} style={{ position: 'absolute' }}>
      <ambientLight intensity={0.65} /><directionalLight position={[6, 14, 8]} intensity={2.2} /><pointLight position={[-7, 6, 4]} intensity={60} color={CY} /><pointLight position={[6, 18, 3]} intensity={60} color={AM} />
      <Rig t={t} words={words} /><Machine t={t} words={words} />
    </ThreeCanvas>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 520, background: 'linear-gradient(#02050bf2, #02050bbb 55%, transparent)' }} />
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 560, background: 'linear-gradient(transparent, #02050bdd 45%, #02050bf5)' }} />
  </div>;
};

// ---------- overlay per chapter: a part number, a title and one precise fact
const Head: React.FC<{ t: number; n: string; title: string; sub?: string; subAt?: number; color?: string }> = ({ t, n, title, sub, subAt = 0.8, color = CY }) => {
  const k = pop(t, 0.15); const s = ramp(t, subAt, subAt + 0.4);
  return <div style={{ position: 'absolute', left: 70, right: 70, top: 130, color: '#fff', fontFamily: F.ui, textAlign: 'center' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, opacity: k, fontFamily: F.mono, fontSize: 30, color, letterSpacing: 4 }}><div style={{ height: 3, width: 130 * ramp(t, 0.2, 0.9), background: color }} />{n}<div style={{ height: 3, width: 130 * ramp(t, 0.2, 0.9), background: color }} /></div>
    <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: -2, lineHeight: 1.04, marginTop: 14, opacity: k, transform: `translateY(${(1 - k) * 24}px)`, textWrap: 'balance' as any }}>{title}</div>
    {sub ? <div style={{ fontSize: 36, color: '#a9c6dd', marginTop: 16, lineHeight: 1.3, opacity: s, transform: `translateY(${(1 - s) * 12}px)` }}>{sub}</div> : null}
  </div>;
};
const Chip: React.FC<{ k: number; y: number; children: React.ReactNode; color?: string }> = ({ k, y, children, color = AM }) => k <= 0 ? null :
  <div style={{ position: 'absolute', top: y, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: Math.min(1, k), transform: `scale(${0.8 + 0.2 * k})` }}>
    <div style={{ fontFamily: F.mono, fontSize: 38, color: '#fff', padding: '14px 28px', border: `3px solid ${color}`, borderRadius: 14, background: 'rgba(5,11,22,0.9)' }}>{children}</div></div>;

const scenes: StyleDef['scenes'] = {
  hook: ({ t, cue }: SceneProps) => <><Head t={t} n="TEARDOWN" title="How a chatbot writes one word" /><Chip k={pop(t, cue('apart'))} y={1340} color={CY}>let’s open it up ↓</Chip></>,
  tokens: ({ t, cue }) => <><Head t={t} n="PART 01 / 07" title="Tokenizer" sub="Text → word pieces → ID numbers" subAt={cue('words')} /><Chip k={pop(t, cue('number'))} y={1340}>“cat” → 3797</Chip></>,
  embed: ({ t, cue }) => <><Head t={t} n="PART 02 / 07" title="Embeddings" sub="Each ID looks up a long list of values" subAt={cue('list')} color={AM} /><Chip k={pop(t, cue('position'))} y={1340} color={CY}>+ position: order matters</Chip></>,
  attention: ({ t, cue }) => <><Head t={t} n="PART 03 / 07" title="Attention" sub="Each token looks back and weighs what matters" subAt={cue('looks')} /><Chip k={pop(t, cue('matter'))} y={1340}>thicker line = more weight</Chip></>,
  mlp: ({ t, cue }) => <><Head t={t} n="PART 04 / 07" title="Feed-forward network" sub="Refines every token on its own" subAt={cue('refines')} color={PK} /><Chip k={pop(t, cue('block'))} y={1340} color={PK}>attention + network = 1 block</Chip></>,
  stack: ({ t, cue }) => <><Head t={t} n="PART 05 / 07" title="Stack the blocks" sub="Large models repeat it dozens of times" subAt={cue('dozens')} /></>,
  logits: ({ t, cue }) => <><Head t={t} n="PART 06 / 07" title="A score for every token" sub="The last position’s vector → vocabulary scores" subAt={cue('score')} color={AM} /><Chip k={pop(t, cue('thousand', 1))} y={1340}>often 100,000+ tokens</Chip></>,
  sample: ({ t, cue }) => <><Head t={t} n="PART 07 / 07" title="Pick one" sub="softmax → probabilities (illustrative values)" subAt={cue('probabilities')} color={PK} /><Chip k={pop(t, cue('temperature'))} y={1340} color={PK}>temperature = how adventurous</Chip></>,
  loop: ({ t, cue }) => <><Head t={t} n="THE LOOP" title="Then it all runs again" sub="The new token joins the input" subAt={cue('joins')} color={AM} /><Chip k={pop(t, cue('one'))} y={1340}>one token at a time</Chip></>,
};

const def: StyleDef = { id: 'teardown-llm', title: 'How an LLM picks its next word', hook: { bg: 'rgba(5,9,18,0.9)', color: '#fff', accent: '#ffb547', font: F.ui }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.ui, size: 62, color: '#ffffff', dim: '#6f8aa3', accent: AM, y: 1490 } };
export default def;

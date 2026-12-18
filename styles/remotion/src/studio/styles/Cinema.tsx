// "Cinematic 3D": one night-time archive, lit like a film set. Pages float in ranks; a question is a beam of light;
// the retrieved pages fly to a glowing model core. The camera moves continuously between chapters.
import React from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, Word, ramp, lerp, pop, rnd, clamp01, W, H } from '../engine';

const GOLD = '#f5c26b', BLUE = '#6aa8ff';
const CAM: Record<string, number[]> = { // x, y, z, lookY
  hook: [0, 2, 19, -1.6], problem: [5, 1, 13, -2.6], library: [-7, 4, 17, -1.6], question: [3, 0, 15, -2.6], retrieve: [6, 3, 13, -1.6], augment: [0, 1, 14, -2.6], generate: [-3, 0, 13, -3.6], caveat: [4, 4, 17, -1.6], takeaway: [0, 2, 21, -1.6] };
const starts = (w: Word[]) => w.filter((x, i) => !i || w[i - 1].chapter !== x.chapter);
const Rig: React.FC<{ t: number; words: Word[] }> = ({ t, words }) => {
  const { camera } = useThree(); const s = starts(words); let i = s.length - 1; while (i > 0 && t < s[i].s - 0.2) i--;
  const a = CAM[s[Math.max(0, i - 1)].chapter], b = CAM[s[i].chapter]; const k = i ? ramp(t, s[i].s - 0.2, s[i].s + 1.6) : 1;
  const v = a.map((x, j) => lerp(x, b[j], k));
  camera.position.set(v[0] + Math.sin(t * 0.23) * 0.8, v[1] + Math.sin(t * 0.17) * 0.4, v[2]); camera.lookAt(0, v[3], 0); return null;
};
const pageTex = (seed: number, hot: boolean) => { const c = document.createElement('canvas'); c.width = 128; c.height = 176; const g = c.getContext('2d')!;
  g.fillStyle = hot ? '#fff1d2' : '#c9d4ea'; g.fillRect(0, 0, 128, 176); g.fillStyle = hot ? '#8a5a10' : '#4a5a80'; g.fillRect(14, 14, 70, 10);
  for (let i = 0; i < 9; i++) g.fillRect(14, 38 + i * 14, 62 + rnd(seed * 10 + i) * 38, 5); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const TEX = () => Array.from({ length: 6 }, (_, i) => pageTex(i, false)); const HOT = () => pageTex(42, true);
const PAGES = Array.from({ length: 90 }, (_, i) => ({ x: (i % 10 - 4.5) * 1.5, y: (Math.floor(i / 10) % 3 - 1) * 2.3, z: -Math.floor(i / 30) * 3.4 - 1 }));
const PICK = [3, 16, 7];

const World: React.FC<{ t: number; words: Word[] }> = ({ t, words }) => {
  const at = Object.fromEntries(starts(words).map((w) => [w.chapter, w.s]));
  const tex = React.useMemo(TEX, []); const hot = React.useMemo(HOT, []);
  const split = ramp(t, at.library, at.library + 1.5); const search = ramp(t, at.question + 0.5, at.retrieve);
  const fly = ramp(t, at.retrieve + 0.3, at.augment + 1.5); const back = ramp(t, at.takeaway, at.takeaway + 1.2);
  const core: [number, number, number] = [0, -3.9, 3];
  const think = ramp(t, at.generate, at.generate + 0.6) * (1 - ramp(t, at.caveat, at.caveat + 0.5));
  return <>
    <color attach="background" args={['#04060d']} /><fog attach="fog" args={['#04060d', 14, 34]} />
    <ambientLight intensity={0.55} /><directionalLight position={[6, 8, 8]} intensity={1.1} color="#cfe0ff" />
    <pointLight position={core} intensity={25 + think * 90 + Math.sin(t * 6) * 6 * think} color={GOLD} />
    {PAGES.map((p, i) => { const k = PICK.indexOf(i); const chosen = k >= 0; const lift = chosen ? fly * (1 - back) : 0;
      const tx = (k - 1) * 2.4, ty = -1.1 + (k === 1 ? 0.3 : 0), tz = 4.2;
      const bob = Math.sin(t * 0.8 + i) * 0.1; const lit = chosen && t > at.retrieve;
      return <mesh key={i} position={[lerp(p.x * lerp(0.75, 1, split), tx, lift), lerp(p.y * lerp(0.75, 1, split) + bob, ty, lift), lerp(p.z, tz, lift)]} rotation={[0, (rnd(i) - 0.5) * 0.3 * (1 - lift), 0]} scale={chosen ? 1 + lift * 0.45 : 1}>
        <planeGeometry args={[1.15, 1.6]} /><meshStandardMaterial map={lit ? hot : tex[i % 6]} emissive={lit ? GOLD : '#10182c'} emissiveIntensity={lit ? 0.35 : 1} side={THREE.DoubleSide} />
      </mesh>; })}
    {search > 0 && t < at.augment && <mesh position={[lerp(-9, 9, (search * 2) % 1), 0, 0.2]}><boxGeometry args={[0.12, 9, 0.12]} /><meshBasicMaterial color={BLUE} /></mesh>}
    <group position={core}>
      <mesh rotation={[t * 0.4, t * 0.6, 0]}><icosahedronGeometry args={[1.15, 1]} /><meshStandardMaterial color="#7a5a2a" emissive={GOLD} emissiveIntensity={0.5 + think} flatShading /></mesh>
      <mesh rotation={[1.3, t * 0.5, 0]}><torusGeometry args={[1.8, 0.035, 10, 90]} /><meshBasicMaterial color={BLUE} /></mesh>
    </group>
    {Array.from({ length: 120 }, (_, i) => <mesh key={'d' + i} position={[(rnd(i) - 0.5) * 30, ((rnd(i + 50) * 24 + t * 0.25) % 24) - 12, (rnd(i + 90) - 0.6) * 18]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#8fa6d8" /></mesh>)}
  </>;
};
const Backdrop: StyleDef['Backdrop'] = ({ t, words }) => { useFonts(); return <div style={{ position: 'absolute', inset: 0, background: '#04060d' }}>
  <ThreeCanvas width={W} height={H} camera={{ fov: 46, position: [0, 2, 19] }}><Rig t={t} words={words} /><World t={t} words={words} /></ThreeCanvas>
  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(4,6,13,.92),rgba(4,6,13,0) 24%,rgba(4,6,13,0) 76%,rgba(4,6,13,.9) 88%)' }} /></div>; };
const Head: React.FC<{ t: number; k: string; children: string }> = ({ t, k, children }) => { const a = ramp(t, 0.1, 0.8); return <div style={{ position: 'absolute', left: 80, right: 80, top: 170, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 28}px)` }}>
  <div style={{ fontFamily: F.ui, fontSize: 28, letterSpacing: 10, color: GOLD }}>{k}</div><div style={{ fontFamily: F.serif, fontSize: 86, lineHeight: 1.08, color: '#fff', marginTop: 14 }}>{children}</div></div>; };
const Card: React.FC<{ k: number; y: number; children: React.ReactNode }> = ({ k, y, children }) => k <= 0 ? null : <div style={{ position: 'absolute', left: 110, right: 110, top: y, padding: '22px 30px', borderRadius: 20, background: 'rgba(8,12,24,.92)', border: `2px solid ${GOLD}`, textAlign: 'center', fontFamily: F.ui, fontSize: 40, color: '#fff', opacity: clamp01(k) }}>{children}</div>;
const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <Head t={t} k="RAG">Retrieval augmented generation</Head>,
  problem: ({ t, cue }) => <><Head t={t} k="THE PROBLEM">It only knows its training</Head><Card k={pop(t, cue('guess'))} y={1350}>no source → it may guess</Card></>,
  library: ({ t, cue }) => <><Head t={t} k="STEP 1">Index your documents</Head><Card k={pop(t, cue('meaning'))} y={1350}>small passages, searchable by meaning</Card></>,
  question: ({ t, cue }) => <><Head t={t} k="STEP 2">Search before answering</Head><Card k={pop(t, cue('ask'))} y={1350}>“What is our refund policy?”</Card></>,
  retrieve: ({ t, cue }) => <><Head t={t} k="STEP 3">Retrieve</Head><Card k={pop(t, cue('few'))} y={1350}>the closest passages</Card></>,
  augment: ({ t, cue }) => <><Head t={t} k="STEP 4">Augment the prompt</Head><Card k={pop(t, cue('placed'))} y={1350}>question + passages → prompt</Card></>,
  generate: ({ t, cue }) => <><Head t={t} k="STEP 5">Generate</Head><Card k={pop(t, cue('source'))} y={1350}>answer, with its source</Card></>,
  caveat: ({ t, cue }) => <><Head t={t} k="WATCH OUT">Wrong page, wrong answer</Head><Card k={pop(t, cue('matters'))} y={1350}>retrieval quality matters most</Card></>,
  takeaway: ({ t, cue }) => <><Head t={t} k="REMEMBER">Retrieve, then generate</Head><Card k={pop(t, cue('open'))} y={1350}>an open-book exam for AI</Card></>,
};
const def: StyleDef = { id: 'cinema-rag', title: 'How RAG works', hook: { bg: 'rgba(4,6,13,0.78)', color: '#fff', accent: GOLD, font: F.serif }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.ui, size: 56, color: '#fff', dim: '#70809f', accent: GOLD, y: 1540 } };
export default def;

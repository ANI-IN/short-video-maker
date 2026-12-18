// "Scanning table": real space carving. The photos are renders of Blender's Suzanne head (pipeline/studio_assets/
// recon_views.py); the voxels in recon.json are computed from those images alone (recon_carve.py).
import React, { useLayoutEffect, useRef } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { Img, staticFile } from 'remotion';
import * as THREE from 'three';
import { F, useFonts } from '../../lib/fonts';
import { StyleDef, SceneProps, Word, ramp, pop, clamp01, W, H } from '../engine';
import data from './recon.json';

const INK = '#f1f4f8', HI = '#ffb000', CY = '#36d6c3';
const starts = (w: Word[]) => Object.fromEntries(w.filter((x, i) => !i || w[i - 1].chapter !== x.chapter).map((x) => [x.chapter, x.s]));
const view = (n: number) => staticFile(`studio/recon/view${String(n).padStart(2, '0')}.png`);
type Stage = { count: number; voxels: number[][] };
const STAGES = data.stages as unknown as Record<string, Stage>;
const cell = (2 * data.half) / data.grid;

const Voxels: React.FC<{ stage: string; spin: number }> = ({ stage, spin }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const v = stage === '0' ? null : STAGES[stage].voxels;
  useLayoutEffect(() => {
    if (!ref.current || !v) return; const m = new THREE.Matrix4();
    // Blender is z-up, three.js is y-up
    v.forEach(([i, j, k], n) => { m.setPosition((i + 0.5) * cell - data.half, (k + 0.5) * cell - data.half, -((j + 0.5) * cell - data.half)); ref.current!.setMatrixAt(n, m); });
    ref.current.count = v.length; ref.current.instanceMatrix.needsUpdate = true;
  });
  return <group rotation={[0, spin, 0]}>
    {v ? <instancedMesh key={stage} ref={ref} args={[undefined, undefined, v.length]} frustumCulled={false}><boxGeometry args={[cell * 0.92, cell * 0.92, cell * 0.92]} /><meshStandardMaterial color="#e8873a" roughness={0.6} /></instancedMesh>
      : <mesh><boxGeometry args={[2 * data.half, 2 * data.half, 2 * data.half]} /><meshStandardMaterial color="#e8873a" roughness={0.6} /></mesh>}
  </group>;
};
const Look: React.FC = () => { const { camera } = useThree(); camera.position.set(0, 2.4, 9); camera.lookAt(0, 0, 0); return null; };
const three = (stage: string, spin: number) => <ThreeCanvas width={W} height={900} camera={{ fov: 30 }} style={{ position: 'absolute', top: 440 }}>
  <Look /><ambientLight intensity={0.7} /><directionalLight position={[4, 6, 5]} intensity={2.2} /><directionalLight position={[-6, 1, 2]} intensity={0.7} color={CY} />
  <Voxels stage={stage} spin={spin} /></ThreeCanvas>;

const Backdrop: StyleDef['Backdrop'] = ({ t, words }) => {
  useFonts(); const s = starts(words);
  const in3d = t >= s.block && t < s.takeaway + 99;
  // which carving stage is on the table at time t
  let stage = '0';
  if (t >= s.carve) stage = t < s.carve + (s.more - s.carve) * 0.55 ? '1' : '2';
  if (t >= s.more) { const k = (t - s.more) / (s.limit - s.more); stage = k < 0.25 ? '4' : k < 0.5 ? '8' : k < 0.72 ? '16' : '48'; }
  if (t >= s.limit) stage = '48';
  const spin = stage === '1' ? 0 : t >= s.more ? Math.sin((t - s.more) * 0.45) * 0.85 : 0.5;
  const n = stage === '0' ? 0 : Number(stage);
  return <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%,#2b3240,#0c0f15 72%)' }}>
    {in3d ? three(stage, spin) : null}
    {in3d && n > 0 && <div style={{ position: 'absolute', left: 0, right: 0, top: 1350, textAlign: 'center', fontFamily: F.mono, fontSize: 36, color: CY }}>photos used: {n} · cubes left: {STAGES[stage].count.toLocaleString('en-US')}</div>}
  </div>;
};
const Head: React.FC<{ t: number; k: string; children: string }> = ({ t, k, children }) => <div style={{ position: 'absolute', left: 60, right: 60, top: 160, textAlign: 'center', opacity: ramp(t, 0.1, 0.6) }}>
  <div style={{ fontFamily: F.mono, fontSize: 28, letterSpacing: 8, color: HI }}>{k}</div><div style={{ fontFamily: F.ui, fontWeight: 800, fontSize: 66, lineHeight: 1.12, color: INK, marginTop: 14 }}>{children}</div></div>;
const Photo: React.FC<{ n: number; x: number; y: number; s: number; o?: number; outline?: boolean }> = ({ n, x, y, s, o = 1, outline }) => o <= 0 ? null :
  <div style={{ position: 'absolute', left: x, top: y, width: s, height: s, background: outline ? '#000' : '#eef1f5', borderRadius: 14, overflow: 'hidden', opacity: clamp01(o), transform: `scale(${0.85 + 0.15 * clamp01(o)})`, boxShadow: '0 14px 40px #0008' }}>
    <Img src={view(n)} style={{ width: s, height: s, filter: outline ? 'brightness(0) invert(1)' : 'none' }} /></div>;
const Sheet: React.FC<{ t: number; outline?: boolean }> = ({ t, outline }) => <>{[0, 3, 6, 9, 13, 18, 23, 27, 32].map((n, i) => <Photo key={n} n={n} x={90 + (i % 3) * 310} y={500 + Math.floor(i / 3) * 290} s={280} o={pop(t, 0.2 + i * 0.16)} outline={outline} />)}</>;

const scenes: StyleDef['scenes'] = {
  hook: ({ t }: SceneProps) => <><Head t={t} k="3D RECONSTRUCTION">From photos to shape</Head><Sheet t={t} /></>,
  photos: ({ t }) => { const n = Math.floor(t * 9) % 36; return <><Head t={t} k="STEP 1">Photograph all around</Head><Photo n={n} x={190} y={560} s={700} o={ramp(t, 0, 0.3)} /></>; },
  cameras: ({ t }) => <><Head t={t} k="STEP 2">Know each camera</Head><svg width={1080} height={1920} style={{ position: 'absolute' }}>
    {Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.283 + t * 0.25; const x = 540 + Math.sin(a) * 390, y = 880 + Math.cos(a) * 230; return <g key={i} opacity={clamp01(pop(t, 0.2 + i * 0.12))}><line x1={x} y1={y} x2={540} y2={880} stroke={CY} strokeWidth={3} strokeDasharray="10 12" /><rect x={x - 34} y={y - 24} width={68} height={48} rx={8} fill={INK} /><circle cx={x} cy={y} r={15} fill="#0c0f15" /></g>; })}</svg>
    <Photo n={0} x={415} y={755} s={250} /></>,
  outline: ({ t, cue }) => <><Head t={t} k="STEP 3">Find the outline</Head><Sheet t={3} outline={t > cue('separates')} /></>,
  block: ({ t }) => <Head t={t} k="STEP 4">Start with a solid block</Head>,
  carve: ({ t }) => <Head t={t} k="STEP 5">Carve away what’s outside</Head>,
  more: ({ t }) => <Head t={t} k="REPEAT">The shape appears</Head>,
  limit: ({ t }) => <Head t={t} k="THE CATCH">Hollows stay filled</Head>,
  modern: ({ t }) => <Head t={t} k="TODAY">Colors and neural networks go further</Head>,
  takeaway: ({ t }) => <Head t={t} k="REMEMBER">Know where you stood</Head>,
};
const def: StyleDef = { id: 'recon-3d', title: '3D from flat photos', hook: { bg: 'rgba(12,15,21,0.9)', color: INK, accent: HI, font: F.ui }, transition: 'fade', Backdrop, scenes,
  captions: { font: F.ui, size: 54, color: '#fff', dim: '#6f7a8c', accent: HI, y: 1540 } };
export default def;

import React from 'react';
import { Composition } from 'remotion';
import { Film, FilmProps, StyleDef, W, H } from './engine';
import teardown from './styles/Teardown';
import kinetic from './styles/Kinetic';
import particles from './styles/Particles';
import sketch from './styles/Sketch';
import math from './styles/MathPlot';
import blueprint from './styles/Blueprint';
import isometric from './styles/Isometric';
import anatomy from './styles/Anatomy';
import fluid from './styles/Fluid';
import physics from './styles/Physics';
import documentary from './styles/Documentary';
import cinema from './styles/Cinema';
import hud from './styles/Hud';
import lottie from './styles/LottieDns';
import recon from './styles/Recon';
import fiber from './styles/Fiber';

export const STYLES: Record<string, StyleDef> = Object.fromEntries([teardown, kinetic, particles, sketch, math, blueprint, isometric, anatomy, fluid, physics, documentary, cinema, hud, lottie, recon, fiber].map((d) => [d.id, d]));
const Studio: React.FC<FilmProps> = (p) => <Film {...p} def={STYLES[p.style]} />;

export const StudioCompositions: React.FC = () => <Composition id="Studio" component={Studio as any} width={W} height={H} fps={30} durationInFrames={1800}
  defaultProps={{ style: teardown.id, words: [{ cap: 'Preview', chapter: 'hook', s: 0.2, e: 1 }], duration: 3, audio: '' }}
  calculateMetadata={({ props }: any) => ({ durationInFrames: Math.round(props.duration * 30) })} />;

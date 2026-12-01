// Every tunable number and colour of the 3D scene lives here, so the look can be adjusted
// in one place. This file must stay free of three.js imports: it is also used by the loader,
// which ships in the main bundle.
import type { MountainOptions } from '@/three/mountain/generateMountain'

export const MOUNTAIN_OPTIONS: MountainOptions = {
  seed: 7,
  radius: 28,
  height: 14,
  rings: 16,
  segments: 28,
  plateauRadius: 0.03,
  ringSpacingPower: 1.4,
  noiseAmplitude: 0.35,
}

/** Retina screens render at most 2x; 3x phones would cost 2.25x more pixels for no visible gain */
export const MAX_PIXEL_RATIO = 2

export const CAMERA = {
  fov: 45,
  near: 0.1,
  far: 400,
  /** Distance from the mountain axis */
  orbitRadius: 46,
  height: 16,
  /** Height of the point the camera looks at */
  targetY: 8,
  /** Radians per second; one lap takes about two minutes */
  orbitSpeed: 0.05,
} as const

export const FOG = { near: 45, far: 150 } as const

/** Scales the placeholder up so it reads at orbit distance; the real model gets its own sizing */
export const CHARACTER_SCALE = 1.5

export const PALETTE = {
  sky: '#141733',
  ground: '#1b2040',
  grass: '#2f6b57',
  rock: '#6c7090',
  snow: '#f4f6ff',
  sun: '#ffd9b0',
  skyLight: '#8fa0ff',
  groundLight: '#1a1d3a',
  characterBody: '#8b5cf6',
  characterHead: '#f2c9a5',
} as const

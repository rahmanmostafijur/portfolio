// Every tunable number and colour of the 3D scene lives here, so the look can be adjusted
// in one place. This file must stay free of three.js imports: it is also used by the loader,
// which ships in the main bundle.
import type { RockOptions } from '@/three/rock/generateRock'

/** The boulder the character stands on: a convex body with a flat top, in world units */
export const ROCK_OPTIONS: RockOptions = {
  seed: 11,
  radius: 3.4,
  height: 1.5,
  rings: 6,
  segments: 13,
  plateauRadius: 0.38,
  ringSpacingPower: 1,
  slopeFalloff: 0.55,
  noiseAmplitude: 0.45,
}

/** The open cylinder lined with rings of curved screens */
export const WELL = {
  shape: {
    radius: 11,
    ringCount: 3,
    /** 16:10, matching the project image size */
    aspect: 1.6,
    ringGap: 0.35,
    floorClearance: 1.2,
    topPadding: 1.5,
    frameThickness: 0.12,
  },
  /** Widest a screen may be, in degrees of arc around the well */
  maxSpanDegrees: 45,
  /** Share of its slot a screen fills; the rest is the gap between neighbours */
  fill: 0.94,
  /** Where the first screen of the lowest ring is centred: 180 is straight behind the character */
  startAngleDegrees: 180,
  /** Stand-in until profile.ts lists each project's real views */
  placeholderViewsPerProject: 3,
} as const

/** The cracked floor: a disc, textured by repeating one procedural tile */
export const GROUND = {
  radius: 60,
  /** World units covered by one repeat of the texture */
  tileSize: 12,
  bumpScale: 2,
  texture: { size: 1024, cells: 12, seed: 5 },
} as const

/** Retina screens render at most 2x; 3x phones would cost 2.25x more pixels for no visible gain */
export const MAX_PIXEL_RATIO = 2

export const CAMERA = {
  fov: 45,
  near: 0.1,
  far: 200,
  /** Eye-level framing on the character, with the screens curving around and above */
  finalPosition: [0, 3.2, 9.5],
  finalTarget: [0, 3.9, 0],
} as const

export const FOG = { near: 8, far: 70 } as const

/** Light strengths: a dim fill, the orange light behind the character, and a soft front light */
export const LIGHTS = { fill: 0.6, back: 2.6, front: 2 } as const

/** The soft halo behind the character */
export const GLOW = { position: [0, 3.2, -3], size: 16, opacity: 0.7 } as const

/** Floating motes of dust inside the well */
export const DUST = { count: 400, seed: 21, radius: 10, height: 18, size: 0.04 } as const

/** Standing height of the character, in world units. The placeholder is scaled to match. */
export const CHARACTER_HEIGHT = 2.7

/** Where the character model is served from; until the file exists, the placeholder is shown */
export const CHARACTER_URL = '/models/character.glb'

/** Warm, dusty palette. Change colours here; nothing else in the scene hard-codes one. */
export const PALETTE = {
  sky: '#1d0e07',
  fog: '#1d0e07',
  groundDust: '#8c7052',
  groundCrack: '#24130a',
  rockBase: '#2e1c12',
  rockTop: '#7d5334',
  backLight: '#ff7a2e',
  frontFill: '#ffd2a8',
  fillSky: '#9a5a34',
  fillGround: '#1d0e07',
  glow: '#ff8c3a',
  dust: '#ffcf9a',
  wall: '#2a1a10',
  frame: '#120a06',
  screen: '#3a261b',
  characterBody: '#3d5a80',
  characterHead: '#f2c9a5',
} as const

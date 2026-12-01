// Every tunable number and colour of the 3D scene lives here, so the look can be adjusted
// in one place. This file must stay free of three.js imports: it is also used by the loader,
// which ships in the main bundle, and by scripts/bake-textures.mjs.
import type { RockOptions } from '@/three/rock/generateRock'

/** The boulder the character stands on: a convex body with a flat top, in world units */
export const ROCK_OPTIONS: RockOptions = {
  seed: 11,
  radius: 3.4,
  height: 1.5,
  rings: 22,
  segments: 56,
  plateauRadius: 0.38,
  ringSpacingPower: 1,
  slopeFalloff: 0.55,
  noiseAmplitude: 0.6,
  detailAmplitude: 0.22,
  silhouetteAmplitude: 0.2,
  gullyDepth: 0.4,
  uvScale: 3,
}

/** Height of the floor disc; just under zero so the rock's base does not z-fight with it */
export const FLOOR_Y = -0.02

/** How far the rock is sunk into the floor, so it grows out of the ground instead of sitting on it */
export const ROCK_SINK = 0.3

/** Height of the flat top of the rock above the floor, where the character's feet go */
export const ROCK_TOP_Y = ROCK_OPTIONS.height - ROCK_SINK

/**
 * The textures are baked once by `npm run bake:textures` into public/textures/, so nothing is
 * generated while the page loads. Changing a size, seed or cell count here needs a new bake.
 */
export const TEXTURES = {
  ground: {
    size: 2048,
    /** Cells of the main crack network across one tile: more cells, smaller plates */
    cells: 9,
    seed: 5,
    /** How steep the cracks read in the normal map */
    normalStrength: 3,
    albedoUrl: '/textures/ground-albedo.webp',
    normalUrl: '/textures/ground-normal.webp',
  },
  rock: { size: 1024, seed: 3, url: '/textures/rock-detail.webp' },
  /**
   * WebP quality (0 to 100) for the baked files. Normal maps get more: they hold directions, not a
   * picture, so compression error shows up as soft, blocky crack edges where the lighting reads.
   */
  quality: { picture: 88, normal: 95 },
} as const

/** The cracked floor: a disc, textured by repeating one baked tile */
export const GROUND = {
  radius: 60,
  /** World units covered by one repeat of the texture */
  tileSize: 12,
  normalScale: 1,
} as const

/** How strongly the rock's surface texture shows as relief */
export const ROCK_BUMP_SCALE = 8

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

/** Retina screens render at most 2x; 3x phones would cost 2.25x more pixels for no visible gain */
export const MAX_PIXEL_RATIO = 2

export const CAMERA = {
  fov: 45,
  near: 0.1,
  far: 200,
  /** Eye-level framing on the character, with the screens curving around and above */
  finalPosition: [0, 3.2, 9.5],
  finalTarget: [0, 3.5, 0],
} as const

export const FOG = { near: 6, far: 48 } as const

/**
 * Light strengths. The spot lights are in candela, so they fall off with distance: that is what
 * makes a warm pool around the rock that fades to near-black.
 */
export const LIGHTS = { fill: 0.1, pool: 1100, back: 420, front: 70 } as const

/** The soft halo behind the character */
export const GLOW = { position: [0, 3.2, -3], size: 16, opacity: 0.7 } as const

/** Floating motes of dust inside the well */
export const DUST = { count: 400, seed: 21, radius: 10, height: 18, size: 0.04 } as const

/** Standing height of the character, in world units. The placeholder is scaled to match. */
export const CHARACTER_HEIGHT = 2.7

/** Where the character model is served from; until the file exists, the placeholder is shown */
export const CHARACTER_URL = '/models/character.glb'

/**
 * Warm, dusty palette. Change colours here; nothing else in the scene hard-codes one.
 * `groundPlate` tints the neutral baked floor texture, so it can change without a new bake.
 */
export const PALETTE = {
  sky: '#050302',
  fog: '#080503',
  groundPlate: '#5a4636',
  rockBase: '#1f1812',
  rockTop: '#54463a',
  poolLight: '#ffb676',
  backLight: '#ff7a2e',
  frontFill: '#ffd2a8',
  fillSky: '#7a4a2e',
  fillGround: '#050302',
  glow: '#ff8c3a',
  dust: '#ffcf9a',
  wall: '#1a100a',
  frame: '#0c0705',
  screen: '#3a261b',
  characterBody: '#3d5a80',
  characterHead: '#f2c9a5',
} as const

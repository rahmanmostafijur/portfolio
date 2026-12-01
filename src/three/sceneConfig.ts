// Every tunable number and colour of the 3D scene lives here, so the look can be adjusted
// in one place. This file must stay free of three.js imports: it is also used by the loader,
// which ships in the main bundle, and by scripts/bake-textures.mjs.
import type { RockOptions } from '@/three/rock/generateRock'

/** The low, wide mound the character stands on: a gentle dome with a flat top, in world units */
export const ROCK_OPTIONS: RockOptions = {
  seed: 11,
  radius: 4.8,
  height: 0.7,
  rings: 22,
  segments: 56,
  plateauRadius: 0.4,
  ringSpacingPower: 1,
  slopeFalloff: 0.9,
  noiseAmplitude: 0.5,
  detailAmplitude: 0.25,
  silhouetteAmplitude: 0.2,
  gullyDepth: 0.3,
  uvScale: 3,
}

/** Height of the floor disc; just under zero so the rock's base does not z-fight with it */
export const FLOOR_Y = -0.02

/** How far the rock is sunk into the floor, so it grows out of the ground instead of sitting on it */
export const ROCK_SINK = 0.15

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

/** The ring of floating curved screens around the character */
export const WELL = {
  shape: {
    radius: 11,
    ringCount: 3,
    /** 16:10, matching the project image size */
    aspect: 1.6,
    /** Clear space between rings, so the glow behind shows through */
    ringGap: 1,
    /** Space under the lowest ring: it sits at the camera's eye level */
    floorClearance: 0.25,
  },
  /** Widest a screen may be, in degrees of arc around the well */
  maxSpanDegrees: 45,
  /** Share of its slot a screen fills; the rest is the clear gap between neighbours */
  fill: 0.88,
  /** Where the first screen of the lowest ring is centred: 180 is straight behind the character */
  startAngleDegrees: 180,
  /** How much of the full angle toward the viewer each ring leans (0 flat, 1 aimed straight at the eye) */
  tiltStrength: 0.5,
  /** Stand-in until profile.ts lists each project's real views */
  placeholderViewsPerProject: 3,
} as const

/**
 * The screens are dark with a faint glow, so they stand out against the bright backdrop. The
 * placeholder picture on each is drawn at this size (16:10, like the project images).
 */
export const SCREEN = { emissiveIntensity: 0.9, texture: { width: 512, height: 320, rimWidth: 4 } } as const

/** Overall brightness after tone mapping: below 1 darkens everything, keeping highlights from clipping */
export const EXPOSURE = 0.8

/** Retina screens render at most 2x; 3x phones would cost 2.25x more pixels for no visible gain */
export const MAX_PIXEL_RATIO = 2

/**
 * Standing height of the character, in world units. At this camera distance he fills about half
 * the viewport height: 2.7 / (2 * 6.5 * tan(22.5 degrees)) is about 0.5.
 */
export const CHARACTER_HEIGHT = 2.7

export const CAMERA = {
  fov: 45,
  near: 0.1,
  far: 400,
  /** Knee-to-waist height, close in, looking slightly up at the character with the bottom ring behind him */
  finalPosition: [0, 1.5, 6.5],
  finalTarget: [0, 2, 0],
} as const

/** The scroll-driven descent from a top-down view into the final pose */
export const DESCENT = {
  /** Camera height at the top, straight above the character; high enough to see the whole ring of screens */
  startHeight: 42,
  /** How many screen heights of scrolling it takes to reach the bottom */
  scrollScreens: 3.5,
  /** How fast the camera catches up with the scroll position, per second (higher is snappier) */
  smoothing: 6,
  /** Share of the descent over which the title fades out */
  titleFadeEnd: 0.18,
  /** The glows behind the character fade in between these two points of the descent (see glowStrength) */
  glowFade: { start: 0.65, end: 0.95 },
  /** Fog while looking down from the top: far enough that the whole well stays clear */
  topFog: { near: 40, far: 140 },
} as const

/** Distance haze in the glow's colour: the floor and far screens melt into amber instead of black */
export const FOG = { near: 2, far: 30 } as const

/**
 * Light strengths. The hemisphere light is the warm ambient fill; the spot lights are in candela,
 * so they fall off with distance, which makes the pool of light around the rock.
 */
export const LIGHTS = { fill: 0.5, pool: 700, back: 420, front: 380 } as const

/** The close glow right behind the character, and the huge halo behind the screens that lights the gaps */
export const GLOW = { position: [0, 2.2, -3], size: 20, opacity: 0.35 } as const
export const HALO = { position: [0, 6, -18], size: 60, opacity: 0.3 } as const

/** Low layers of mist hugging the floor, so the air is thickest near the ground */
export const HAZE = { heights: [0.15, 0.5], radius: 30, opacity: 0.035 } as const

/** The colour at the horizon, shared by the sky and the fog so the floor melts into the backdrop exactly */
const HORIZON = '#f09538'

/** The backdrop dome behind everything: amber at the horizon, deepening toward the top and bottom */
export const SKY = {
  radius: 150,
  /** Position 0 is straight down, 0.5 the horizon, 1 straight up */
  stops: [
    { at: 0, color: '#6b2e12' },
    { at: 0.42, color: '#d9822f' },
    { at: 0.5, color: HORIZON },
    { at: 0.62, color: '#e87c2e' },
    { at: 0.8, color: '#c85a1e' },
    { at: 1, color: '#7a2f12' },
  ],
} as const

/** Floating motes of dust inside the ring */
export const DUST = { count: 400, seed: 21, radius: 10, height: 18, size: 0.04 } as const

/** Where the character model is served from; until the file exists, the placeholder is shown */
export const CHARACTER_URL = '/models/character.glb'

/**
 * Warm, dusty palette. Change colours here; nothing else in the scene hard-codes one.
 * `groundPlate` tints the neutral baked floor texture, so it can change without a new bake.
 * `sky` and `fog` both use the horizon colour, so the floor melts into the backdrop exactly.
 */
export const PALETTE = {
  sky: HORIZON,
  fog: HORIZON,
  loaderBackground: '#140a06',
  titleText: '#fff1de',
  titleShadow: 'rgba(110, 40, 0, 0.55)',
  groundPlate: '#6a5240',
  rockBase: '#1f1812',
  rockTop: '#54463a',
  poolLight: '#ffb676',
  backLight: '#ff7a2e',
  frontFill: '#ffd2a8',
  fillSky: '#ffc27d',
  fillGround: '#a85a28',
  glow: '#ffa040',
  halo: '#ffb24d',
  haze: '#ffa650',
  dust: '#ffcf9a',
  screenFace: '#1c1815',
  screenFaceDeep: '#131010',
  screenText: 'rgba(255, 226, 200, 0.34)',
  screenCounter: 'rgba(255, 226, 200, 0.22)',
  screenRim: 'rgba(255, 196, 130, 0.55)',
  characterBody: '#3d5a80',
  characterHead: '#f2c9a5',
} as const

// Every tunable number and colour of the 3D scene lives here, so the look can be adjusted
// in one place. This file must stay free of three.js imports: it is also used by the loader,
// which ships in the main bundle, and by scripts/bake-textures.mjs.
import type { RockOptions } from '@/three/rock/generateRock'

/**
 * The rugged peak the character stands on, in world units: small and tall, with a summit just wide
 * enough for his feet (plateauRadius * radius = 0.45 each way), steep irregular slopes, and fine detail
 * from ridged multi-octave noise, stepped ledges and narrow cracks. The mesh is dense (56 rings of
 * 144 segments, about 8,000 vertices) so that detail is real geometry, and the rings crowd toward the
 * summit where it is seen up close. `uvScale` sets how large one repeat of the relief texture is.
 */
export const ROCK_OPTIONS: RockOptions = {
  seed: 11,
  radius: 2.8,
  height: 2.7,
  rings: 56,
  segments: 144,
  plateauRadius: 0.16,
  ringSpacingPower: 1.3,
  slopeFalloff: 1.05,
  noiseAmplitude: 0.22,
  detailAmplitude: 0.07,
  silhouetteAmplitude: 0.2,
  gullyDepth: 0.14,
  uvScale: 1.6,
  ridgeAmplitude: 0.2,
  ledgeStrength: 0.55,
  ledgeHeight: 0.34,
  crackDepth: 0.07,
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

/** Overall brightness after tone mapping (ACES filmic): below 1 darkens everything, keeping highlights from clipping */
export const EXPOSURE = 0.8

/**
 * Post-processing. The scene is rendered into a half-float target (so the bright glows keep values
 * above 1), a bloom pass lifts only the pixels above `threshold`, a pass applies the ACES tone
 * mapping, and SMAA smooths the edges. The bloom works on a chain of half-size and smaller targets,
 * which keeps it cheap. `msaaSamples` adds hardware multisampling to the first target as well: 0 is
 * off, 4 is the usual. Measured on an integrated GPU at 1080p, 4 samples halved the frame rate, and
 * SMAA gives clean edges for a fraction of that cost, so it is the default.
 *
 * `bloom.threshold` is linear luminance before tone mapping. It has to sit between the brightest pixel
 * of the character (about 0.85, see CHARACTER_MATERIAL) and the background glow (which reaches about
 * 1.0 across tens of thousands of pixels), so that only the glow blooms. It is not a free artistic knob.
 */
export const POST = {
  msaaSamples: 0,
  smaa: true,
  bloom: { strength: 0.32, radius: 0.6, threshold: 0.9 },
} as const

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
  /**
   * Low and close, below the summit and looking about 25 degrees up at the character, so he fills about
   * half the height of the frame and the summit and upper slopes of the peak fill the bottom of it. He is
   * 2.7 tall at about 6 from the camera: 2.7 / (2 * 6 * tan(22.5 degrees)) is about 0.5, a little less once
   * the upward angle foreshortens him. The target is at his waist, so he sits in the middle of the frame.
   */
  finalPosition: [0, 1.6, 5.6],
  finalTarget: [0, ROCK_TOP_Y + 1.5, 0],
} as const

/** The scroll-driven descent from a top-down view into the final pose */
export const DESCENT = {
  /**
   * Camera height at the top, straight above the character. Chosen so all three rings of screens fill
   * the opening view: low enough that they are large, high enough that the outermost, which leans
   * toward the camera and so looks biggest, still fits inside the viewport height.
   */
  startHeight: 39,
  /** How many screen heights of scrolling it takes to reach the bottom */
  scrollScreens: 3.5,
  /** How fast the camera catches up with the scroll position, per second (higher is snappier) */
  smoothing: 6,
  /** Share of the descent over which the title fades out */
  titleFadeEnd: 0.18,
  /**
   * The glows behind the character fade in between these two points of the descent (see glowStrength),
   * and the warm floor atmosphere fades out over the same range (see atmosphereStrength)
   */
  glowFade: { start: 0.65, end: 0.95 },
  /** Fog while looking down from the top: far enough that the whole well stays clear */
  topFog: { near: 40, far: 140 },
} as const

/** Distance haze in the glow's colour: the floor and far screens melt into amber instead of black */
export const FOG = { near: 2, far: 30 } as const

/**
 * Light strengths. The hemisphere light is the warm ambient fill; the spot lights are in candela,
 * so they fall off with distance, which makes the pool of light around the rock. `shadowKey` is the
 * near-overhead light that casts the character's shadow; `rim` and `hair` are the lights from behind.
 */
export const LIGHTS = { fill: 0.5, pool: 700, shadowKey: 450, rim: 1600, hair: 200, front: 900 } as const

/**
 * Soft shadows from the pool light, cast by the character and the rock. `radius` is how many shadow-map
 * texels the edge is blurred over (larger is softer, but too large shows banding), `bias` and
 * `normalBias` stop the surfaces shadowing themselves.
 */
export const SHADOWS = { mapSize: 2048, radius: 6, bias: -0.0004, normalBias: 0.035 } as const

/**
 * The warm atmosphere seen from above: a broad glow lying flat on the floor under the whole well, so
 * the floor and the gaps between the rings read as amber instead of black. It is drawn under the
 * opaque screens, so they stay dark and stand out against it. It fades out over DESCENT.glowFade,
 * exactly as the glows behind the character fade in.
 */
export const ATMOSPHERE = {
  height: 0.05,
  /** Width of the glow's square; it fades to nothing at half this from the middle */
  size: 90,
  /** Lower than it once was: additive light is now added before tone mapping, in linear light, which reads brighter */
  opacity: 0.2,
  /**
   * Strength of a warm light shining straight down while the camera looks down: it lights the rock and
   * the floor, so the mound reads as a lit mound rather than a dark pit against the glowing floor.
   * Fades out together with the glow.
   */
  topLight: 0.4,
  /**
   * Opacity from the middle (0) to the edge (1). Deliberately not brightest in the middle: the pool of
   * light already lights the rock there, and the glow is for the floor under and around the rings.
   */
  profile: [
    [0, 0.45],
    [0.25, 0.6],
    [0.55, 0.3],
    [1, 0],
  ],
} as const

/** The close glow right behind the character, and the huge halo behind the screens that lights the gaps */
export const GLOW = { position: [0, ROCK_TOP_Y + 1.7, -3], size: 20, opacity: 0.45 } as const
export const HALO = { position: [0, ROCK_TOP_Y + 4, -18], size: 60, opacity: 0.75 } as const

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
 * The idle animation. To swap it, put the Mixamo FBX (exported "Without Skin") in source-models/, set
 * `sourceFile` to its name and run `npm run build:character`; that merges it into the model under
 * `clipName`, which is what the scene loops. (`npm run build:character -- other.fbx` overrides
 * `sourceFile` for one run.) The slow turn below is layered on top of whichever clip plays.
 */
export const CHARACTER_ANIMATION = { sourceFile: 'looking-around.fbx', clipName: 'Idle' } as const

/**
 * A slow, eased turn laid over the idle clip: the body swings a little left and right, and the head
 * leads it, so he seems to take in the scene. One full left-and-right cycle takes `periodSeconds`.
 * Angles are in degrees from straight ahead; the head angle is extra, on top of the body's.
 */
export const CHARACTER_MOTION = {
  periodSeconds: 13,
  bodyYawDegrees: 9,
  headYawDegrees: 11,
  /** The head moves this far ahead of the body in time, as if the eyes go first */
  headLeadSeconds: 0.7,
  /** The turn eases in over this long at the start, so it never begins with a jerk */
  rampSeconds: 3,
} as const

/**
 * How the character's materials are softened after loading. The model ships with fully metallic
 * factors and sharp roughness maps, which gives hard highlights; clothes and skin are not metal, so
 * metalness is removed and roughness raised to a soft, even sheen, and the fine normal-map detail is
 * eased so skin and fabric do not look etched.
 *
 * `brightness` scales every albedo. The pool and overhead lights are strong because the dark rock and
 * floor need them; on skin and a white shirt they gave a linear luminance near 5, well above the bloom
 * threshold, so he glowed and his face washed out. At 0.12 he peaks at about 0.85 (face about 0.65),
 * under POST.bloom.threshold, so only the background glow blooms. Measured with the character's own
 * pixels in a float render target; if the lights change, re-measure rather than eyeball it.
 */
export const CHARACTER_MATERIAL = { roughness: 0.82, metalness: 0, normalScale: 0.6, brightness: 0.12 } as const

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
  /** A tight dark halo plus a wide soft one: keeps cream text readable over amber without a backdrop */
  titleShadow: '0 1px 3px rgba(50, 16, 0, 0.7), 0 2px 26px rgba(50, 16, 0, 0.65)',
  groundPlate: '#6a5240',
  rockBase: '#1f1812',
  rockTop: '#54463a',
  poolLight: '#ffb676',
  /** The strong orange lights from behind, which draw the bright edge along the character */
  rimLight: '#ff7a2e',
  /** The paler, warmer light from above and behind, for his hair and the tops of his shoulders */
  hairLight: '#ffb070',
  frontFill: '#ffd2a8',
  fillSky: '#ffc27d',
  fillGround: '#a85a28',
  glow: '#ffa040',
  atmosphere: '#ff8a2a',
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

// The maths of the scroll-driven descent: where the camera is for a given scroll position, how
// thick the fog is, how the title fades, and how the camera catches up with the scroll.
// Pure functions with no three.js, so the path is unit-tested; DescentCamera.tsx applies it each frame.

export type Vec3 = readonly [number, number, number]

export interface CameraPose {
  position: Vec3
  /** Angle above the horizon the camera looks: -PI/2 is straight down, 0 is level, positive is up */
  pitchRadians: number
}

export interface DescentShape {
  /** Height of the camera at the top of the descent, directly above the target */
  startHeight: number
  /** Where the camera ends up, at the bottom of the descent */
  finalPosition: Vec3
  /** The point the camera keeps looking at all the way down */
  target: Vec3
}

export interface FogRange {
  near: number
  far: number
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

/** Eases in and out with zero speed at both ends. */
const smootherstep = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10)

/** Fast at first, then settling. */
const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3

/**
 * Camera for a descent progress from 0 (top) to 1 (bottom).
 *
 * The camera drops from directly above the target to the final pose. Its height eases in and out;
 * it backs away from the axis early, so it is well clear of the character before it gets low. Instead
 * of a look-at (which breaks when looking straight down), the pitch is worked out so the camera
 * faces the target at every point: straight down at the top, slightly up at the bottom.
 * Being a pure function of progress, the path is exactly reversible.
 */
export function cameraPose(progress: number, shape: DescentShape): CameraPose {
  const t = clamp01(progress)
  const [finalX, finalY, finalZ] = shape.finalPosition
  const [, targetY, targetZ] = shape.target

  const y = shape.startHeight + (finalY - shape.startHeight) * smootherstep(t)
  const z = finalZ * easeOutCubic(t)
  return { position: [finalX, y, z], pitchRadians: Math.atan2(targetY - y, z - targetZ) }
}

/**
 * Fog distances for a descent progress. Looking down from the top the camera is far from
 * everything, so the fog starts far away; it closes in as the camera comes down to the floor.
 */
export function fogAt(progress: number, top: FogRange, bottom: FogRange): FogRange {
  const t = smootherstep(clamp01(progress))
  return {
    near: top.near + (bottom.near - top.near) * t,
    far: top.far + (bottom.far - top.far) * t,
  }
}

/**
 * Moves `current` toward `target`, covering a share of the remaining distance that depends on the
 * elapsed time. The same total time gives the same result however it is split into frames, so the
 * camera feels identical at 30 and 144 frames per second.
 */
export function damp(current: number, target: number, rate: number, deltaSeconds: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * deltaSeconds))
}

/** Share (0 to 1) of the scrollable distance travelled, for a scroll container's measurements. */
export function scrollProgress(scrollTop: number, scrollHeight: number, clientHeight: number): number {
  const scrollable = scrollHeight - clientHeight
  if (!(scrollable > 0)) return 0
  return clamp01(scrollTop / scrollable)
}

/**
 * How strong the glows behind the character should be for a descent progress: off until `start`,
 * full from `end`. The glows are camera-facing sprites, and seen from above a sprite's flat plane
 * slices through the floor, leaving a straight edge where the floor starts hiding it. They are only
 * needed once the camera is level with the character, where that plane is nearly vertical and the
 * problem disappears.
 */
export function glowStrength(progress: number, start: number, end: number): number {
  if (!(end > start)) throw new Error('The glow must reach full strength after it starts')
  return smootherstep(clamp01((progress - start) / (end - start)))
}

/**
 * How strong the warm atmosphere on the floor should be for a descent progress: the mirror image of
 * glowStrength. From above, the floor and the gaps between the rings would be black, so a flat glow
 * lying on the floor lights them; it is full strength until `start` and gone by `end`. By then the
 * camera is level and the glows behind the character do that job, so the two hand over to each other
 * and their strengths always add up to one.
 */
export function atmosphereStrength(progress: number, start: number, end: number): number {
  return 1 - glowStrength(progress, start, end)
}

export interface TitleFade {
  opacity: number
  scale: number
}

/** How the title looks at a descent progress: full at the top, gone by `fadeEnd`, swelling as it goes. */
export function titleFade(progress: number, fadeEnd: number): TitleFade {
  if (!(fadeEnd > 0 && fadeEnd <= 1)) throw new Error('The title fade distance must be above 0 and at most 1')
  const gone = smootherstep(clamp01(progress / fadeEnd))
  return { opacity: 1 - gone, scale: 1 + 0.12 * gone }
}

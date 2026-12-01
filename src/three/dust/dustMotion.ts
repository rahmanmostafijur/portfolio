// Floating dust motes: where they start and how they drift. Pure maths, no three.js.

import { hash01 } from '@/three/procedural/noise'

export interface DustOptions {
  count: number
  seed: number
  /** Radius of the cylinder the motes float in */
  radius: number
  height: number
}

export interface DustField {
  /** x, y, z per mote */
  positions: Float32Array
  /** Upward speed of each mote, in world units per second */
  speeds: Float32Array
  /** Offset of each mote's sideways sway, so they do not all move together */
  phases: Float32Array
}

export type DustMotion = Pick<DustField, 'speeds' | 'phases'>

const MIN_SPEED = 0.05
const MAX_SPEED = 0.25
/** The sway is a slow circle: this is its angular speed, and the sideways speed it produces */
const SWAY_RATE = 0.35
const SWAY_SPEED = 0.12

export function createDust({ count, seed, radius, height }: DustOptions): DustField {
  if (!Number.isInteger(count) || count < 1) throw new Error('Dust needs at least one mote')
  if (!(radius > 0)) throw new Error('Dust radius must be positive')
  if (!(height > 0)) throw new Error('Dust height must be positive')

  const positions = new Float32Array(count * 3)
  const speeds = new Float32Array(count)
  const phases = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    const angle = Math.PI * 2 * hash01(i, 0, seed)
    // The square root spreads motes evenly over the disc instead of crowding the middle
    const distance = radius * Math.sqrt(hash01(i, 1, seed))
    positions[i * 3] = Math.sin(angle) * distance
    positions[i * 3 + 1] = height * hash01(i, 2, seed)
    positions[i * 3 + 2] = Math.cos(angle) * distance
    speeds[i] = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * hash01(i, 3, seed)
    phases[i] = Math.PI * 2 * hash01(i, 4, seed)
  }

  return { positions, speeds, phases }
}

/**
 * Moves every mote one step, in place. This is the one deliberate mutation in the scene: it runs
 * every frame over a buffer the GPU reads, so allocating a fresh array each time would only add
 * garbage-collection pauses.
 */
export function advanceDust(
  positions: Float32Array,
  motion: DustMotion,
  deltaSeconds: number,
  elapsedSeconds: number,
  height: number,
): void {
  for (let i = 0; i < motion.speeds.length; i++) {
    const sway = elapsedSeconds * SWAY_RATE + motion.phases[i]
    positions[i * 3] += Math.cos(sway) * SWAY_SPEED * deltaSeconds
    positions[i * 3 + 2] += Math.sin(sway) * SWAY_SPEED * deltaSeconds

    let y = positions[i * 3 + 1] + motion.speeds[i] * deltaSeconds
    if (y > height) y -= height
    positions[i * 3 + 1] = y
  }
}

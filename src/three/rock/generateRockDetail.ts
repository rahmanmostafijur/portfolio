// Draws a tileable rock-surface relief map as plain bytes, for use as a bump map. Pure and
// seeded, so it is unit-tested in Node and run from the bake script (scripts/bake-textures.mjs).
//
// Three layers: ridged noise (sharp creases like weathered rock), broad lumps and fine grain. Every
// noise is tileable, so the texture repeats without a seam. There are deliberately no strata or
// other straight bands: the map is projected onto the rock from several directions (see
// rock/triplanarBump.ts), and any band in it would show as parallel stripes from one of them,
// above all when looking straight down at the rock.
import { clamp01, tileableFractalNoise, tileableValueNoise } from '@/three/procedural/noise'

export interface RockDetailOptions {
  /** Width and height of the square texture in pixels */
  size: number
  seed: number
}

const MIN_SIZE = 8
const RIDGE_OCTAVES = 5
const RIDGE_PERIOD = 4
/** Whole lumps across the texture, so they line up at the edges: broad, isotropic swells, not bands */
const LUMP_PERIOD = 3

/** Creases: 1 along thin lines where the noise crosses 0.5, falling away on either side. */
function ridged(u: number, v: number, seed: number): number {
  let sum = 0
  let weight = 1
  let total = 0
  for (let octave = 0; octave < RIDGE_OCTAVES; octave++) {
    const scale = 2 ** octave
    const noise = tileableValueNoise(u * RIDGE_PERIOD * scale, v * RIDGE_PERIOD * scale, RIDGE_PERIOD * scale, seed + octave)
    const crease = 1 - Math.abs(noise * 2 - 1)
    sum += weight * crease * crease
    total += weight
    weight *= 0.55
  }
  return sum / total
}

export function generateRockDetail({ size, seed }: RockDetailOptions): Uint8ClampedArray {
  if (!Number.isInteger(size) || size < MIN_SIZE) throw new Error(`Rock detail size must be an integer of at least ${MIN_SIZE}`)

  const detail = new Uint8ClampedArray(size * size)
  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size
      const creases = ridged(u, v, seed)
      const lumps = tileableFractalNoise(u * LUMP_PERIOD, v * LUMP_PERIOD, LUMP_PERIOD, seed + 20, 3)
      const grain = tileableFractalNoise(u * 48, v * 48, 48, seed + 30, 2)
      detail[py * size + px] = clamp01(0.62 * creases + 0.2 * lumps + 0.18 * grain) * 255
    }
  }
  return detail
}

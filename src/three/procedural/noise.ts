// Seeded 2D noise shared by the rock and the cracked ground.
// Everything is a pure function of its inputs: the same seed always gives the same result.

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** Deterministic hash of an integer lattice point to a number in [0, 1) */
export function hash01(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)) | 0
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/** Smoothly interpolated random values on an integer lattice, in [0, 1] */
export function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const top = hash01(ix, iy, seed) * (1 - sx) + hash01(ix + 1, iy, seed) * sx
  const bottom = hash01(ix, iy + 1, seed) * (1 - sx) + hash01(ix + 1, iy + 1, seed) * sx
  return top * (1 - sy) + bottom * sy
}

/** Layers of value noise at doubling frequency and halving strength, normalised to [0, 1] */
export function fractalNoise(x: number, y: number, seed: number, frequency: number, octaves: number): number {
  let sum = 0
  let amplitude = 1
  let total = 0
  let currentFrequency = frequency
  for (let octave = 0; octave < octaves; octave++) {
    sum += amplitude * valueNoise(x * currentFrequency, y * currentFrequency, seed + octave)
    total += amplitude
    amplitude *= 0.5
    currentFrequency *= 2
  }
  return sum / total
}

// Builds a low-poly mountain as plain typed arrays. It has no three.js import on purpose:
// the geometry is just numbers, so it can be unit-tested in Node and fed to any renderer.
//
// Layout: a polar grid. Vertex 0 is the summit; ring k (1..rings) holds `segments` vertices.
// Height = a smooth cone profile with a flat summit, plus seeded noise that fades out at the
// summit (so the character has flat ground) and at the rim (so the mountain meets the ground cleanly).

export interface MountainOptions {
  /** Same seed, same mountain */
  seed: number
  /** Ground radius of the mountain, in world units */
  radius: number
  /** Summit height, in world units */
  height: number
  rings: number
  segments: number
  /** Flat summit radius as a fraction (0 up to, not including, 1) of `radius` */
  plateauRadius: number
  /** Above 1 packs the rings closer together near the summit, where detail matters most */
  ringSpacingPower: number
  /** Noise strength as a fraction of `height` */
  noiseAmplitude: number
}

export interface MountainMesh {
  /** x, y, z per vertex */
  positions: Float32Array
  /** Three vertex indices per triangle, wound counter-clockwise seen from above */
  indices: Uint32Array
  /** Vertex height divided by summit height (0..1), used to colour snow, rock and grass */
  heightRatio: Float32Array
  peakHeight: number
}

const MIN_RINGS = 2
const MIN_SEGMENTS = 3
/** How quickly the cone narrows; above 1 gives concave, mountain-like slopes */
const SLOPE_FALLOFF = 1.5
/** Noise features per world unit of the first octave */
const NOISE_FREQUENCY = 0.09
const NOISE_OCTAVES = 3
/** Share of a cell a vertex may drift, so the grid does not look machine-made */
const JITTER = 0.5
/** Fraction of the slope (from the summit rim) over which the noise fades in */
const NOISE_FADE_IN = 0.25

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** Deterministic hash of an integer lattice point to a number in [0, 1) */
function hash01(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)) | 0
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/** Smoothly interpolated random values on an integer lattice */
function valueNoise(x: number, y: number, seed: number): number {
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

/** Layers of value noise at doubling frequency, normalised to [0, 1] */
function fractalNoise(x: number, y: number, seed: number): number {
  let sum = 0
  let amplitude = 1
  let total = 0
  let frequency = NOISE_FREQUENCY
  for (let octave = 0; octave < NOISE_OCTAVES; octave++) {
    sum += amplitude * valueNoise(x * frequency, y * frequency, seed + octave)
    total += amplitude
    amplitude *= 0.5
    frequency *= 2
  }
  return sum / total
}

function assertValid(options: MountainOptions): void {
  const { radius, height, rings, segments, plateauRadius, ringSpacingPower, noiseAmplitude } = options
  if (!(radius > 0)) throw new Error('Mountain radius must be positive')
  if (!(height > 0)) throw new Error('Mountain height must be positive')
  if (!Number.isInteger(rings) || rings < MIN_RINGS) {
    throw new Error(`Mountain needs at least ${MIN_RINGS} rings`)
  }
  if (!Number.isInteger(segments) || segments < MIN_SEGMENTS) {
    throw new Error(`Mountain needs at least ${MIN_SEGMENTS} segments`)
  }
  if (!(plateauRadius >= 0 && plateauRadius < 1)) {
    throw new Error('Plateau radius must be a fraction below 1')
  }
  // Below 1 the gaps shrink outward, and a ring's jitter could then carry it past its neighbour
  // and flip triangles. At 1 or more every ring sits farther from its inner neighbour than it jitters.
  if (!(ringSpacingPower >= 1)) throw new Error('Ring spacing power must be at least 1')
  if (!(noiseAmplitude >= 0)) throw new Error('Noise amplitude cannot be negative')
}

/** Ground radius of every ring, innermost first; the last one is exactly `radius` */
function ringRadii(options: MountainOptions): number[] {
  const { radius, rings, ringSpacingPower } = options
  return Array.from({ length: rings }, (_, i) => Math.pow((i + 1) / rings, ringSpacingPower) * radius)
}

function heightAt(options: MountainOptions, x: number, z: number, t: number): number {
  const { seed, height, plateauRadius, noiseAmplitude } = options
  // 0 on the flat summit, 1 at the rim
  const slope = clamp01((t - plateauRadius) / (1 - plateauRadius))
  const base = height * Math.pow(1 - slope, SLOPE_FALLOFF)
  // Zero noise on the summit and at the rim, strongest in between
  const noiseWeight = smoothstep(0, NOISE_FADE_IN, slope) * (1 - slope)
  const noise = (fractalNoise(x, z, seed) - 0.5) * 2 * noiseAmplitude * height * noiseWeight
  return Math.min(height, Math.max(0, base + noise))
}

function buildIndices(rings: number, segments: number): Uint32Array {
  const vertexAt = (ring: number, segment: number): number => 1 + (ring - 1) * segments + (segment % segments)
  const triangleCount = segments + (rings - 1) * segments * 2
  const indices = new Uint32Array(triangleCount * 3)
  let cursor = 0
  const push = (a: number, b: number, c: number): void => {
    indices[cursor++] = a
    indices[cursor++] = b
    indices[cursor++] = c
  }

  // Fan from the summit to the first ring
  for (let j = 0; j < segments; j++) {
    push(0, vertexAt(1, j + 1), vertexAt(1, j))
  }
  // Two triangles for each quad between neighbouring rings
  for (let ring = 1; ring < rings; ring++) {
    for (let j = 0; j < segments; j++) {
      const a = vertexAt(ring, j)
      const b = vertexAt(ring, j + 1)
      const c = vertexAt(ring + 1, j)
      const d = vertexAt(ring + 1, j + 1)
      push(a, b, c)
      push(b, d, c)
    }
  }
  return indices
}

export function generateMountain(options: MountainOptions): MountainMesh {
  assertValid(options)
  const { seed, radius, height, rings, segments } = options

  const vertexCount = 1 + rings * segments
  const positions = new Float32Array(vertexCount * 3)
  const heightRatio = new Float32Array(vertexCount)
  const radii = ringRadii(options)
  const angleStep = (Math.PI * 2) / segments

  // Vertex 0: the summit, always at full height
  positions[1] = height
  heightRatio[0] = 1

  for (let ring = 1; ring <= rings; ring++) {
    const isRim = ring === rings
    const ringRadius = radii[ring - 1]
    const spacing = ringRadius - (ring > 1 ? radii[ring - 2] : 0)

    for (let j = 0; j < segments; j++) {
      // The rim stays a clean circle; every inner ring drifts a little
      const radialJitter = isRim ? 0 : (hash01(ring, j, seed + 101) - 0.5) * JITTER * spacing
      const angularJitter = isRim ? 0 : (hash01(ring, j, seed + 202) - 0.5) * JITTER * angleStep
      const distance = ringRadius + radialJitter
      const angle = j * angleStep + angularJitter
      const x = Math.cos(angle) * distance
      const z = Math.sin(angle) * distance
      // Use exactly 1 on the rim so floating-point error cannot lift it off the ground
      const t = isRim ? 1 : distance / radius
      const y = heightAt(options, x, z, t)

      const index = 1 + (ring - 1) * segments + j
      positions[index * 3] = x
      positions[index * 3 + 1] = y
      positions[index * 3 + 2] = z
      heightRatio[index] = y / height
    }
  }

  return { positions, indices: buildIndices(rings, segments), heightRatio, peakHeight: height }
}

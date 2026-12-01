// Builds a rock as plain typed arrays. It has no three.js import on purpose: the geometry is just
// numbers, so it can be unit-tested in Node and fed to any renderer.
//
// Layout: a polar grid. Vertex 0 is the top; ring k (1..rings) holds `segments` vertices.
// Height = a profile curve with a flat top (a cone for `slopeFalloff` above 1, a convex boulder with
// steep flanks below 1), plus layered noise for lumps and roughness, plus radial gullies. All the
// extra shaping fades to nothing at the top (so the character has flat ground) and at the rim (so the
// rock meets the ground cleanly). The outline is wobbled by angular noise so it looks eroded.
import { clamp01, fractalNoise, hash01, smoothstep } from '@/three/procedural/noise'

export interface RockOptions {
  /** Same seed, same rock */
  seed: number
  /** Ground radius of the rock before the outline is wobbled, in world units */
  radius: number
  /** Height of the flat top, in world units */
  height: number
  rings: number
  segments: number
  /** Flat top radius as a fraction (0 up to, not including, 1) of `radius` */
  plateauRadius: number
  /** Above 1 packs the rings closer together near the top, where detail matters most */
  ringSpacingPower: number
  /** Profile curve exponent: above 1 narrows into a concave cone, below 1 swells into a convex boulder */
  slopeFalloff: number
  /** Strength of the broad lumps, as a fraction of `height` */
  noiseAmplitude: number
  /** Strength of the fine roughness, as a fraction of `height` */
  detailAmplitude: number
  /** How far the outline may wobble in and out, as a fraction of `radius` (0 to 0.2) */
  silhouetteAmplitude: number
  /** Depth of the radial erosion grooves, as a fraction of `height` (0 up to, not including, 1) */
  gullyDepth: number
  /** World units covered by one repeat of a texture mapped from above */
  uvScale: number
  /**
   * Strength of ridged multi-octave displacement (sharp crests and creases at several scales), as a
   * fraction of `height`. This is what makes a body read as fractured stone rather than a lump. Default 0.
   */
  ridgeAmplitude?: number
  /** How far the flank is pulled onto flat steps with steep risers: 0 is smooth, 1 fully stepped. Default 0. */
  ledgeStrength?: number
  /** Height of one step, in world units; required when `ledgeStrength` is above 0 */
  ledgeHeight?: number
  /** Depth of narrow cracks cut into the flank, as a fraction of `height` (0 up to, not including, 1). Default 0. */
  crackDepth?: number
}

export interface RockMesh {
  /** x, y, z per vertex */
  positions: Float32Array
  /** Smooth, area-weighted normals, three per vertex */
  normals: Float32Array
  /** Texture coordinates mapped straight down from above, two per vertex */
  uvs: Float32Array
  /** Three vertex indices per triangle, wound counter-clockwise seen from above */
  indices: Uint32Array
  /** Vertex height divided by top height (0..1), for colouring */
  heightRatio: Float32Array
  topHeight: number
}

const MIN_RINGS = 2
const MIN_SEGMENTS = 3
const MAX_SILHOUETTE = 0.2
/** Noise features per world unit: broad lumps, then fine roughness */
const LUMP_FREQUENCY = 0.3
const LUMP_OCTAVES = 3
const ROUGHNESS_FREQUENCY = 1.5
const ROUGHNESS_OCTAVES = 4
/** Position on the noise plane circled to get outline and gully noise that closes up around the rock */
const OUTLINE_FREQUENCY = 1.3
const GULLY_FREQUENCY = 3
/** Share of a cell a vertex may drift, so the grid does not look machine-made */
const JITTER = 0.3
/** Fraction of the slope (from the top's rim) over which the shaping noise fades in */
const NOISE_FADE_IN = 0.25
/** Ridged noise: first octave's features per world unit, and how many octaves are stacked */
const RIDGE_FREQUENCY = 1.1
const RIDGE_OCTAVES = 4
/** Ridged noise averages about this, so subtracting it makes the displacement go both up and down */
const RIDGE_MEAN = 0.45
const RIDGE_OCTAVE_WEIGHT = 0.55
/** Cracks: features per world unit, and how close to the noise's crest a crack must be to cut */
const CRACK_FREQUENCY = 2.2
const CRACK_THRESHOLD = [0.9, 0.985] as const
/** Ledges: how fast the level offset that keeps the steps from being level contour lines varies */
const LEDGE_WARP_FREQUENCY = 0.7
/** Share of one step spent rising (steeply); the rest of the step is the flat tread */
const LEDGE_RISER = [0.3, 0.7] as const

function assertValid(options: RockOptions): void {
  const { radius, height, rings, segments, plateauRadius, ringSpacingPower, slopeFalloff } = options
  const { noiseAmplitude, detailAmplitude, silhouetteAmplitude, gullyDepth, uvScale } = options
  if (!(radius > 0)) throw new Error('Rock radius must be positive')
  if (!(height > 0)) throw new Error('Rock height must be positive')
  if (!Number.isInteger(rings) || rings < MIN_RINGS) throw new Error(`Rock needs at least ${MIN_RINGS} rings`)
  if (!Number.isInteger(segments) || segments < MIN_SEGMENTS) {
    throw new Error(`Rock needs at least ${MIN_SEGMENTS} segments`)
  }
  if (!(plateauRadius >= 0 && plateauRadius < 1)) throw new Error('Plateau radius must be a fraction below 1')
  // Below 1 the gaps shrink outward, so a ring's jitter is more likely to carry it past its neighbour
  if (!(ringSpacingPower >= 1)) throw new Error('Ring spacing power must be at least 1')
  if (!(slopeFalloff > 0)) throw new Error('Slope falloff must be positive')
  if (!(noiseAmplitude >= 0)) throw new Error('Noise amplitude cannot be negative')
  if (!(detailAmplitude >= 0)) throw new Error('Detail amplitude cannot be negative')
  // The outline scales each ring by 1 + amplitude * noise * t^2; beyond this the scaling could push
  // an outer ring inside its neighbour and flip triangles
  if (!(silhouetteAmplitude >= 0 && silhouetteAmplitude <= MAX_SILHOUETTE)) {
    throw new Error(`Silhouette amplitude must be between 0 and ${MAX_SILHOUETTE}`)
  }
  if (!(gullyDepth >= 0 && gullyDepth < 1)) throw new Error('Gully depth must be a fraction below 1')
  if (!(uvScale > 0)) throw new Error('Texture scale must be positive')
  const { ridgeAmplitude = 0, ledgeStrength = 0, ledgeHeight, crackDepth = 0 } = options
  if (!(ridgeAmplitude >= 0)) throw new Error('Ridge amplitude cannot be negative')
  if (!(ledgeStrength >= 0 && ledgeStrength <= 1)) throw new Error('Ledge strength must be between 0 and 1')
  if (ledgeStrength > 0 && !(ledgeHeight !== undefined && ledgeHeight > 0)) {
    throw new Error('Ledges need a positive step height')
  }
  if (!(crackDepth >= 0 && crackDepth < 1)) throw new Error('Crack depth must be a fraction below 1')
  assertQuadsAreNotTooCoarse(options)
}

/**
 * Triangles can flip when a ring's cells are much wider around the ring than they are deep: the
 * outline noise differs between the two ends of a wide cell, and the curve of the ring bows it, so a
 * thin cell can fold over. The settings in sceneConfig.ts are well inside this limit, and the tests
 * sweep ring and segment counts to check that every configuration allowed here stays flat.
 */
const MAX_CELL_ASPECT = 6

function assertQuadsAreNotTooCoarse(options: RockOptions): void {
  const radii = ringRadii(options)
  radii.forEach((ringRadius, i) => {
    const depth = ringRadius - (i > 0 ? radii[i - 1] : 0)
    const width = (Math.PI * 2 * ringRadius) / options.segments
    if (width / depth > MAX_CELL_ASPECT) {
      throw new Error('Rock cells are too wide for their depth: use more segments or fewer rings')
    }
  })
}

/** Ground radius of every ring, innermost first; the last one is exactly `radius` */
function ringRadii(options: RockOptions): number[] {
  const { radius, rings, ringSpacingPower } = options
  return Array.from({ length: rings }, (_, i) => Math.pow((i + 1) / rings, ringSpacingPower) * radius)
}

/** Smooth noise around the circle, in -1..1; closes up because it samples a circle on the noise plane. */
function angularNoise(angle: number, frequency: number, seed: number, octaves: number): number {
  const n = fractalNoise(Math.cos(angle) * frequency + 17.3, Math.sin(angle) * frequency + 5.1, seed, 1, octaves)
  return (n - 0.5) * 2
}

/** 0 almost everywhere, rising to 1 along thin lines around the rock: where the grooves run. */
function gullyLine(angle: number, seed: number): number {
  const ridge = 1 - Math.abs(angularNoise(angle, GULLY_FREQUENCY, seed + 77, 2))
  return smoothstep(0.88, 1, ridge)
}

/** Ridged multi-octave noise in 0..1: sharp crests where the noise crosses its middle, at several scales. */
function ridgedNoise(x: number, z: number, seed: number): number {
  let sum = 0
  let weight = 1
  let total = 0
  for (let octave = 0; octave < RIDGE_OCTAVES; octave++) {
    const noise = fractalNoise(x, z, seed + octave, RIDGE_FREQUENCY * 2 ** octave, 1)
    const crest = 1 - Math.abs(noise * 2 - 1)
    sum += weight * crest * crest
    total += weight
    weight *= RIDGE_OCTAVE_WEIGHT
  }
  return sum / total
}

/** 0 almost everywhere, rising to 1 along thin winding lines: where the cracks run. */
function crackLine(x: number, z: number, seed: number): number {
  const crest = 1 - Math.abs(fractalNoise(x, z, seed + 400, CRACK_FREQUENCY, 2) * 2 - 1)
  return smoothstep(CRACK_THRESHOLD[0], CRACK_THRESHOLD[1], crest)
}

/**
 * Pulls a height onto flat treads joined by steep risers, every `step` world units. The levels are
 * offset by slow noise first, so the treads wander across the flank instead of forming level contour
 * lines, which would read as stripes.
 */
function stepped(height: number, step: number, x: number, z: number, seed: number): number {
  const warp = (fractalNoise(x, z, seed + 300, LEDGE_WARP_FREQUENCY, 2) - 0.5) * 2 * step
  const level = (height + warp) / step
  const whole = Math.floor(level)
  return (whole + smoothstep(LEDGE_RISER[0], LEDGE_RISER[1], level - whole)) * step - warp
}

function heightAt(options: RockOptions, x: number, z: number, t: number, angle: number): number {
  const { seed, height, plateauRadius, slopeFalloff, noiseAmplitude, detailAmplitude, gullyDepth } = options
  const { ridgeAmplitude = 0, ledgeStrength = 0, ledgeHeight, crackDepth = 0 } = options
  // 0 on the flat top, 1 at the rim
  const slope = clamp01((t - plateauRadius) / (1 - plateauRadius))
  const base = height * Math.pow(1 - slope, slopeFalloff)
  // Zero shaping on the top and at the rim, strongest in between
  const flankWeight = smoothstep(0, NOISE_FADE_IN, slope) * (1 - slope)
  const lumps = (fractalNoise(x, z, seed, LUMP_FREQUENCY, LUMP_OCTAVES) - 0.5) * 2 * noiseAmplitude * height
  const roughness =
    (fractalNoise(x, z, seed + 50, ROUGHNESS_FREQUENCY, ROUGHNESS_OCTAVES) - 0.5) * 2 * detailAmplitude * height
  const ridges = ridgeAmplitude > 0 ? (ridgedNoise(x, z, seed + 600) - RIDGE_MEAN) * 2 * ridgeAmplitude * height : 0
  const shaped = base + (lumps + roughness + ridges) * flankWeight

  const withLedges =
    ledgeStrength > 0 && ledgeHeight !== undefined
      ? shaped + (stepped(shaped, ledgeHeight, x, z, seed) - shaped) * ledgeStrength * flankWeight
      : shaped
  const gully = gullyDepth * height * gullyLine(angle, seed) * smoothstep(0.1, 0.45, slope) * (1 - slope)
  const crack = crackDepth > 0 ? crackDepth * height * crackLine(x, z, seed) * flankWeight : 0
  return Math.min(height, Math.max(0, withLedges - gully - crack))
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

  // Fan from the top to the first ring
  for (let j = 0; j < segments; j++) push(0, vertexAt(1, j + 1), vertexAt(1, j))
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

/** Smooth normals: each vertex averages the faces around it, weighted by their area. */
function computeNormals(positions: Float32Array, indices: Uint32Array): Float32Array {
  const normals = new Float32Array(positions.length)
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3]
    const ux = positions[b] - positions[a]
    const uy = positions[b + 1] - positions[a + 1]
    const uz = positions[b + 2] - positions[a + 2]
    const vx = positions[c] - positions[a]
    const vy = positions[c + 1] - positions[a + 1]
    const vz = positions[c + 2] - positions[a + 2]
    // The cross product's length is twice the face area, so adding it unnormalised weights by area
    const nx = uy * vz - uz * vy
    const ny = uz * vx - ux * vz
    const nz = ux * vy - uy * vx
    for (const corner of [a, b, c]) {
      normals[corner] += nx
      normals[corner + 1] += ny
      normals[corner + 2] += nz
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1
    normals[i] /= length
    normals[i + 1] /= length
    normals[i + 2] /= length
  }
  return normals
}

export function generateRock(options: RockOptions): RockMesh {
  assertValid(options)
  const { seed, radius, height, rings, segments, silhouetteAmplitude, uvScale } = options

  const vertexCount = 1 + rings * segments
  const positions = new Float32Array(vertexCount * 3)
  const heightRatio = new Float32Array(vertexCount)
  const radii = ringRadii(options)
  const angleStep = (Math.PI * 2) / segments

  // Vertex 0: the top, always at full height
  positions[1] = height
  heightRatio[0] = 1

  for (let ring = 1; ring <= rings; ring++) {
    const isRim = ring === rings
    const ringRadius = radii[ring - 1]
    const spacing = ringRadius - (ring > 1 ? radii[ring - 2] : 0)
    // Where this ring sits on the profile; exactly 1 on the rim so rounding cannot lift it off the ground
    const t = isRim ? 1 : ringRadius / radius

    for (let j = 0; j < segments; j++) {
      // Every ring drifts a little, so the grid does not look machine-made
      const radialJitter = isRim ? 0 : (hash01(ring, j, seed + 101) - 0.5) * JITTER * spacing
      const angularJitter = isRim ? 0 : (hash01(ring, j, seed + 202) - 0.5) * JITTER * angleStep
      const angle = j * angleStep + angularJitter
      // The outline wobbles more the farther out the ring is, and not at all in the middle
      const outline = 1 + silhouetteAmplitude * angularNoise(angle, OUTLINE_FREQUENCY, seed + 99, 3) * t * t
      const distance = (ringRadius + radialJitter) * outline
      const x = Math.cos(angle) * distance
      const z = Math.sin(angle) * distance
      const y = heightAt(options, x, z, t, angle)

      const index = 1 + (ring - 1) * segments + j
      positions[index * 3] = x
      positions[index * 3 + 1] = y
      positions[index * 3 + 2] = z
      heightRatio[index] = y / height
    }
  }

  const uvs = new Float32Array(vertexCount * 2)
  for (let i = 0; i < vertexCount; i++) {
    uvs[i * 2] = positions[i * 3] / uvScale + 0.5
    uvs[i * 2 + 1] = positions[i * 3 + 2] / uvScale + 0.5
  }

  const indices = buildIndices(rings, segments)
  return { positions, normals: computeNormals(positions, indices), uvs, indices, heightRatio, topHeight: height }
}

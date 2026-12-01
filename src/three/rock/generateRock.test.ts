import { describe, expect, test } from 'vitest'
import { generateRock, type RockOptions } from '@/three/rock/generateRock'

const options: RockOptions = {
  seed: 7,
  radius: 3.4,
  height: 1.5,
  rings: 22,
  segments: 56,
  plateauRadius: 0.38,
  ringSpacingPower: 1,
  slopeFalloff: 0.55,
  noiseAmplitude: 0.45,
  detailAmplitude: 0.12,
  silhouetteAmplitude: 0.2,
  gullyDepth: 0.25,
  uvScale: 3,
}

const withOptions = (overrides: Partial<RockOptions>): RockOptions => ({ ...options, ...overrides })

const vertexCount = 1 + options.rings * options.segments
const triangleCount = options.segments + (options.rings - 1) * options.segments * 2
const meanRatio = (m: { heightRatio: Float32Array }): number =>
  m.heightRatio.reduce((sum, ratio) => sum + ratio, 0) / m.heightRatio.length

describe('generateRock', () => {
  const mesh = generateRock(options)
  const distanceOf = (i: number): number => Math.hypot(mesh.positions[i * 3], mesh.positions[i * 3 + 2])

  test('creates one vertex per grid point plus the centre, with a normal and UV for each', () => {
    expect(mesh.positions).toHaveLength(vertexCount * 3)
    expect(mesh.normals).toHaveLength(vertexCount * 3)
    expect(mesh.uvs).toHaveLength(vertexCount * 2)
    expect(mesh.heightRatio).toHaveLength(vertexCount)
  })

  test('creates the expected number of triangles, referencing only existing vertices', () => {
    expect(mesh.indices).toHaveLength(triangleCount * 3)
    expect(Math.max(...mesh.indices)).toBeLessThan(vertexCount)
  })

  test('produces finite numbers only', () => {
    for (const array of [mesh.positions, mesh.normals, mesh.uvs, mesh.heightRatio]) {
      expect([...array].every(Number.isFinite)).toBe(true)
    }
  })

  test('is deterministic for the same seed and changes shape for another', () => {
    expect(generateRock(options).positions).toEqual(mesh.positions)
    expect(generateRock(withOptions({ seed: 8 })).positions).not.toEqual(mesh.positions)
  })

  test('puts the highest point at the centre, at exactly the requested height', () => {
    const ys = Array.from({ length: vertexCount }, (_, i) => mesh.positions[i * 3 + 1])
    expect(mesh.topHeight).toBe(options.height)
    expect(ys[0]).toBe(options.height)
    expect(Math.max(...ys)).toBe(options.height)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0)
  })

  test('keeps a flat top wide enough to stand on, whatever the roughness', () => {
    const flatRadius = options.plateauRadius * options.radius * 0.95
    const flat: number[] = []
    for (let i = 0; i < vertexCount; i++) if (distanceOf(i) <= flatRadius) flat.push(mesh.positions[i * 3 + 1])
    expect(flat.length).toBeGreaterThan(options.segments)
    expect(flat.every((y) => y === options.height)).toBe(true)
  })

  test('ends at ground level along an eroded, non-circular outline', () => {
    const firstRim = 1 + (options.rings - 1) * options.segments
    const rim = Array.from({ length: options.segments }, (_, j) => firstRim + j)
    for (const i of rim) {
      expect(mesh.positions[i * 3 + 1]).toBe(0)
      expect(distanceOf(i)).toBeGreaterThanOrEqual(options.radius * (1 - options.silhouetteAmplitude) - 1e-6)
      expect(distanceOf(i)).toBeLessThanOrEqual(options.radius * (1 + options.silhouetteAmplitude) + 1e-6)
    }
    const distances = rim.map(distanceOf)
    expect(Math.max(...distances) - Math.min(...distances)).toBeGreaterThan(options.radius * 0.1)
  })

  test('is a clean circle when the silhouette amplitude is zero', () => {
    const round = generateRock(withOptions({ silhouetteAmplitude: 0 }))
    const firstRim = 1 + (options.rings - 1) * options.segments
    for (let j = 0; j < options.segments; j++) {
      const i = firstRim + j
      expect(Math.hypot(round.positions[i * 3], round.positions[i * 3 + 2])).toBeCloseTo(options.radius, 5)
    }
  })

  test('reports height as a 0..1 ratio of the top', () => {
    for (let i = 0; i < vertexCount; i++) {
      expect(mesh.heightRatio[i]).toBeGreaterThanOrEqual(0)
      expect(mesh.heightRatio[i]).toBeLessThanOrEqual(1)
      expect(mesh.heightRatio[i]).toBeCloseTo(mesh.positions[i * 3 + 1] / options.height, 5)
    }
  })

  test('has unit-length normals that all point upward, for smooth shading', () => {
    for (let i = 0; i < vertexCount; i++) {
      const [x, y, z] = [mesh.normals[i * 3], mesh.normals[i * 3 + 1], mesh.normals[i * 3 + 2]]
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 3)
      expect(y).toBeGreaterThan(0)
    }
  })

  test('maps the centre to the middle of the texture', () => {
    expect([mesh.uvs[0], mesh.uvs[1]]).toEqual([0.5, 0.5])
  })

  test('a lower slope falloff gives a fuller, more convex body', () => {
    expect(meanRatio(generateRock(withOptions({ slopeFalloff: 0.3 })))).toBeGreaterThan(meanRatio(mesh))
  })

  test('gullies cut the flanks lower than a smooth rock', () => {
    expect(meanRatio(generateRock(withOptions({ gullyDepth: 0.6 })))).toBeLessThan(meanRatio(generateRock(withOptions({ gullyDepth: 0 }))))
  })

  test('fine detail changes the surface', () => {
    expect(generateRock(withOptions({ detailAmplitude: 0.3 })).positions).not.toEqual(
      generateRock(withOptions({ detailAmplitude: 0 })).positions,
    )
  })

  test('winds every triangle so it faces upward', () => {
    const { positions, indices } = mesh
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]]
      const ux = positions[b * 3] - positions[a * 3]
      const uz = positions[b * 3 + 2] - positions[a * 3 + 2]
      const vx = positions[c * 3] - positions[a * 3]
      const vz = positions[c * 3 + 2] - positions[a * 3 + 2]
      // Y component of (b - a) x (c - a); positive means the face points up
      expect(uz * vx - ux * vz).toBeGreaterThan(0)
    }
  })

  test('never flips a triangle, across a sweep of ring counts, segment counts, outlines and seeds', () => {
    const flippedIn = (rock: ReturnType<typeof generateRock>): number => {
      let flipped = 0
      for (let t = 0; t < rock.indices.length; t += 3) {
        const [a, b, c] = [rock.indices[t], rock.indices[t + 1], rock.indices[t + 2]]
        const area =
          (rock.positions[b * 3 + 2] - rock.positions[a * 3 + 2]) * (rock.positions[c * 3] - rock.positions[a * 3]) -
          (rock.positions[b * 3] - rock.positions[a * 3]) * (rock.positions[c * 3 + 2] - rock.positions[a * 3 + 2])
        if (!(area > 0)) flipped++
      }
      return flipped
    }
    let checked = 0
    for (const rings of [6, 12, 22, 32, 44]) {
      for (const segments of [12, 24, 40, 56, 72]) {
        for (const silhouetteAmplitude of [0, 0.2]) {
          for (const seed of [1, 2, 3]) {
            let rock
            try {
              rock = generateRock(withOptions({ rings, segments, silhouetteAmplitude, seed }))
            } catch {
              continue // a combination the generator refuses is allowed; one it accepts must be clean
            }
            checked++
            expect({ rings, segments, silhouetteAmplitude, seed, flipped: flippedIn(rock) }).toEqual({
              rings,
              segments,
              silhouetteAmplitude,
              seed,
              flipped: 0,
            })
          }
        }
      }
    }
    // Make sure the sweep really exercised many accepted configurations
    expect(checked).toBeGreaterThan(60)
  })

  describe('rugged shaping', () => {
    const rugged = {
      ridgeAmplitude: 0.3,
      ledgeStrength: 0.6,
      ledgeHeight: 0.3,
      crackDepth: 0.12,
    } satisfies Partial<RockOptions>
    const smooth = withOptions({ detailAmplitude: 0, noiseAmplitude: 0, gullyDepth: 0 })
    const ruggedRock = generateRock({ ...smooth, ...rugged })

    /** Average height change between each vertex and the next one around its ring: a measure of fine detail */
    const roughnessOf = (rock: ReturnType<typeof generateRock>): number => {
      let total = 0
      let count = 0
      const { segments, rings } = options
      for (let ring = 1; ring <= rings; ring++) {
        for (let j = 0; j < segments; j++) {
          const a = 1 + (ring - 1) * segments + j
          const b = 1 + (ring - 1) * segments + ((j + 1) % segments)
          total += Math.abs(rock.positions[a * 3 + 1] - rock.positions[b * 3 + 1])
          count++
        }
      }
      return total / count
    }

    test('adds fine detail on top of a smooth body', () => {
      expect(roughnessOf(ruggedRock)).toBeGreaterThan(roughnessOf(generateRock(smooth)) * 2)
    })

    test.each(Object.keys(rugged) as (keyof typeof rugged)[])('%s changes the surface', (key) => {
      // Ledge height cannot be zero while ledges are on, so it is changed to another size instead
      const changed = generateRock({ ...smooth, ...rugged, [key]: key === 'ledgeHeight' ? 0.5 : 0 })
      expect(changed.positions).not.toEqual(ruggedRock.positions)
    })

    test('still has a perfectly flat top and a rim at ground level, whatever the ruggedness', () => {
      const flatRadius = options.plateauRadius * options.radius * 0.95
      const firstRim = 1 + (options.rings - 1) * options.segments
      for (let i = 0; i < vertexCount; i++) {
        const distance = Math.hypot(ruggedRock.positions[i * 3], ruggedRock.positions[i * 3 + 2])
        if (distance <= flatRadius) expect(ruggedRock.positions[i * 3 + 1]).toBe(options.height)
      }
      for (let j = 0; j < options.segments; j++) expect(ruggedRock.positions[(firstRim + j) * 3 + 1]).toBe(0)
      expect(Math.max(...Array.from({ length: vertexCount }, (_, i) => ruggedRock.positions[i * 3 + 1]))).toBe(options.height)
    })

    test('ledges leave flat treads: many neighbouring rings sit at the same height, unlike a smooth slope', () => {
      /** Share of flank ring-to-ring steps that are almost level, compared with the average step */
      const flatShare = (rock: ReturnType<typeof generateRock>): number => {
        const { segments, rings } = options
        const heightAt = (ring: number, j: number): number => rock.positions[(1 + (ring - 1) * segments + j) * 3 + 1]
        const steps: number[] = []
        for (let ring = 1; ring < rings; ring++) {
          for (let j = 0; j < segments; j++) {
            const [lower, upper] = [heightAt(ring, j), heightAt(ring + 1, j)]
            // Only the flank: not the flat top and not the rim, where the height is pinned
            if (lower < options.height && upper > 0) steps.push(Math.abs(upper - lower))
          }
        }
        const mean = steps.reduce((sum, step) => sum + step, 0) / steps.length
        return steps.filter((step) => step < mean * 0.3).length / steps.length
      }
      const ledged = generateRock({ ...smooth, ledgeStrength: 1, ledgeHeight: 0.3 })
      expect(flatShare(ledged)).toBeGreaterThan(flatShare(generateRock(smooth)) + 0.1)
    })

    test.each([
      ['a negative ridge amplitude', { ridgeAmplitude: -0.1 }],
      ['ledges stronger than 1', { ledgeStrength: 1.5 }],
      ['ledges with no height', { ledgeStrength: 0.5, ledgeHeight: 0 }],
      ['cracks as deep as the rock', { crackDepth: 1 }],
    ])('rejects %s', (_label, overrides) => {
      expect(() => generateRock(withOptions(overrides))).toThrow()
    })
  })

  test.each([
    ['too few rings', { rings: 1 }],
    ['quads far wider around the ring than they are deep (too few segments for the rings)', { rings: 22, segments: 12 }],
    ['too few segments', { segments: 2 }],
    ['a plateau as wide as the rock', { plateauRadius: 1 }],
    ['a non-positive radius', { radius: 0 }],
    ['a non-positive height', { height: -3 }],
    ['a non-positive slope falloff', { slopeFalloff: 0 }],
    ['ring spacing that shrinks outward (jitter could cross rings)', { ringSpacingPower: 0.5 }],
    ['a silhouette wobble too large to keep the rings in order', { silhouetteAmplitude: 0.5 }],
    ['negative detail', { detailAmplitude: -0.1 }],
    ['gullies as deep as the rock', { gullyDepth: 1 }],
    ['a non-positive texture scale', { uvScale: 0 }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => generateRock(withOptions(overrides))).toThrow()
  })
})

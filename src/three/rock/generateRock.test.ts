import { describe, expect, test } from 'vitest'
import { generateRock, type RockOptions } from '@/three/rock/generateRock'

const options: RockOptions = {
  seed: 7,
  radius: 28,
  height: 14,
  rings: 16,
  segments: 28,
  plateauRadius: 0.03,
  ringSpacingPower: 1.4,
  slopeFalloff: 1.5,
  noiseAmplitude: 0.35,
}

const withOptions = (overrides: Partial<RockOptions>): RockOptions => ({
  ...options,
  ...overrides,
})

const vertexCount = 1 + options.rings * options.segments
const triangleCount = options.segments + (options.rings - 1) * options.segments * 2

describe('generateRock', () => {
  const mesh = generateRock(options)

  test('creates one vertex per grid point plus the centre', () => {
    expect(mesh.positions).toHaveLength(vertexCount * 3)
    expect(mesh.heightRatio).toHaveLength(vertexCount)
  })

  test('creates the expected number of triangles', () => {
    expect(mesh.indices).toHaveLength(triangleCount * 3)
  })

  test('only references vertices that exist', () => {
    expect(Math.max(...mesh.indices)).toBeLessThan(vertexCount)
  })

  test('produces finite numbers only', () => {
    expect([...mesh.positions].every(Number.isFinite)).toBe(true)
    expect([...mesh.heightRatio].every(Number.isFinite)).toBe(true)
  })

  test('is deterministic for the same seed', () => {
    const again = generateRock(options)
    expect(again.positions).toEqual(mesh.positions)
    expect(again.indices).toEqual(mesh.indices)
  })

  test('changes shape for a different seed', () => {
    const other = generateRock(withOptions({ seed: 8 }))
    expect(other.positions).not.toEqual(mesh.positions)
  })

  test('puts the highest point at the centre, at exactly the requested height', () => {
    const ys = Array.from({ length: vertexCount }, (_, i) => mesh.positions[i * 3 + 1])
    expect(mesh.topHeight).toBe(options.height)
    expect(ys[0]).toBe(options.height)
    expect(Math.max(...ys)).toBe(options.height)
  })

  test('never dips below the base plane', () => {
    const ys = Array.from({ length: vertexCount }, (_, i) => mesh.positions[i * 3 + 1])
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0)
  })

  test('keeps a flat top wide enough to stand on', () => {
    const flatRadius = options.plateauRadius * options.radius
    const flat: number[] = []
    for (let i = 0; i < vertexCount; i++) {
      const x = mesh.positions[i * 3]
      const z = mesh.positions[i * 3 + 2]
      if (Math.hypot(x, z) <= flatRadius) flat.push(mesh.positions[i * 3 + 1])
    }
    // The centre plus at least the whole first ring
    expect(flat.length).toBeGreaterThan(options.segments)
    expect(flat.every((y) => y === options.height)).toBe(true)
  })

  test('ends in a clean circle at ground level', () => {
    const firstOuter = 1 + (options.rings - 1) * options.segments
    for (let j = 0; j < options.segments; j++) {
      const i = firstOuter + j
      expect(mesh.positions[i * 3 + 1]).toBe(0)
      expect(Math.hypot(mesh.positions[i * 3], mesh.positions[i * 3 + 2])).toBeCloseTo(options.radius, 5)
    }
  })

  test('reports height as a 0..1 ratio of the peak', () => {
    for (let i = 0; i < vertexCount; i++) {
      expect(mesh.heightRatio[i]).toBeGreaterThanOrEqual(0)
      expect(mesh.heightRatio[i]).toBeLessThanOrEqual(1)
      expect(mesh.heightRatio[i]).toBeCloseTo(mesh.positions[i * 3 + 1] / options.height, 5)
    }
  })

  test('a lower slope falloff gives a fuller, more convex body', () => {
    const meanRatio = (m: { heightRatio: Float32Array }): number =>
      m.heightRatio.reduce((sum, ratio) => sum + ratio, 0) / m.heightRatio.length
    expect(meanRatio(generateRock(withOptions({ slopeFalloff: 0.5 })))).toBeGreaterThan(meanRatio(mesh))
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

  test.each([
    ['too few rings', { rings: 1 }],
    ['too few segments', { segments: 2 }],
    ['a plateau as wide as the rock', { plateauRadius: 1 }],
    ['a non-positive radius', { radius: 0 }],
    ['a non-positive height', { height: -3 }],
    ['a non-positive slope falloff', { slopeFalloff: 0 }],
    ['ring spacing that shrinks outward (jitter could cross rings)', { ringSpacingPower: 0.5 }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => generateRock(withOptions(overrides))).toThrow()
  })
})

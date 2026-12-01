import { describe, expect, test } from 'vitest'
import { advanceDust, createDust, type DustOptions } from '@/three/dust/dustMotion'

const options: DustOptions = { count: 200, seed: 5, radius: 10, height: 18 }

describe('createDust', () => {
  const dust = createDust(options)

  test('creates one position per particle and per-particle motion', () => {
    expect(dust.positions).toHaveLength(200 * 3)
    expect(dust.speeds).toHaveLength(200)
    expect(dust.phases).toHaveLength(200)
  })

  test('scatters every particle inside the cylinder', () => {
    for (let i = 0; i < options.count; i++) {
      const [x, y, z] = [dust.positions[i * 3], dust.positions[i * 3 + 1], dust.positions[i * 3 + 2]]
      expect(Math.hypot(x, z)).toBeLessThanOrEqual(options.radius)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(options.height)
    }
  })

  test('is deterministic for a seed and different for another', () => {
    expect(createDust(options).positions).toEqual(dust.positions)
    expect(createDust({ ...options, seed: 6 }).positions).not.toEqual(dust.positions)
  })

  test('gives every particle a gentle upward speed', () => {
    expect(Math.min(...dust.speeds)).toBeGreaterThan(0)
    expect(Math.max(...dust.speeds)).toBeLessThan(1)
  })

  test.each([
    ['no particles', { count: 0 }],
    ['a non-positive radius', { radius: 0 }],
    ['a non-positive height', { height: -1 }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => createDust({ ...options, ...overrides })).toThrow()
  })
})

describe('advanceDust', () => {
  test('lifts each particle by its speed times the elapsed time', () => {
    const dust = createDust({ ...options, count: 1 })
    dust.positions[1] = 2
    advanceDust(dust.positions, dust, 1, 0, options.height)
    expect(dust.positions[1]).toBeCloseTo(2 + dust.speeds[0], 5)
  })

  test('wraps a particle that rises past the top back to the bottom', () => {
    const dust = createDust({ ...options, count: 1 })
    dust.positions[1] = options.height - 0.001
    advanceDust(dust.positions, dust, 1, 0, options.height)
    expect(dust.positions[1]).toBeLessThan(1)
    expect(dust.positions[1]).toBeGreaterThanOrEqual(0)
  })

  test('keeps every particle inside the cylinder over a long time', () => {
    const dust = createDust(options)
    for (let frame = 0; frame < 3000; frame++) {
      advanceDust(dust.positions, dust, 1 / 60, frame / 60, options.height)
    }
    for (let i = 0; i < options.count; i++) {
      expect(dust.positions[i * 3 + 1]).toBeGreaterThanOrEqual(0)
      expect(dust.positions[i * 3 + 1]).toBeLessThanOrEqual(options.height)
      expect(Math.hypot(dust.positions[i * 3], dust.positions[i * 3 + 2])).toBeLessThan(options.radius + 1)
    }
  })
})

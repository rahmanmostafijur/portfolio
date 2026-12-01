import { describe, expect, test } from 'vitest'
import {
  clamp01,
  fractalNoise,
  hash01,
  smoothstep,
  tileableFractalNoise,
  tileableValueNoise,
  valueNoise,
} from '@/three/procedural/noise'

describe('hash01', () => {
  test('stays inside [0, 1)', () => {
    for (let i = -50; i < 50; i++) {
      const value = hash01(i, i * 3 - 7, 11)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  test('is deterministic and depends on the seed', () => {
    expect(hash01(4, 9, 1)).toBe(hash01(4, 9, 1))
    expect(hash01(4, 9, 1)).not.toBe(hash01(4, 9, 2))
  })
})

describe('valueNoise', () => {
  test('equals the lattice hash exactly on integer points', () => {
    expect(valueNoise(3, 4, 5)).toBe(hash01(3, 4, 5))
  })

  test('changes smoothly between neighbouring points', () => {
    expect(Math.abs(valueNoise(2.5, 2.5, 3) - valueNoise(2.501, 2.5, 3))).toBeLessThan(0.01)
  })
})

describe('fractalNoise', () => {
  test('stays inside [0, 1]', () => {
    for (let i = 0; i < 200; i++) {
      const value = fractalNoise(i * 0.37, i * 0.91, 7, 0.09, 3)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })
})

describe('tileableValueNoise', () => {
  test('repeats exactly after one period in both directions', () => {
    for (let i = 0; i < 40; i++) {
      const [x, y] = [i * 0.37, i * 0.91]
      expect(tileableValueNoise(x + 6, y, 6, 4)).toBeCloseTo(tileableValueNoise(x, y, 6, 4), 9)
      expect(tileableValueNoise(x, y + 6, 6, 4)).toBeCloseTo(tileableValueNoise(x, y, 6, 4), 9)
    }
  })

  test('stays inside [0, 1] and varies', () => {
    const values = Array.from({ length: 200 }, (_, i) => tileableValueNoise(i * 0.13, i * 0.29, 8, 2))
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...values)).toBeLessThanOrEqual(1)
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.3)
  })
})

describe('tileableFractalNoise', () => {
  test('repeats after one period, whatever the octave count', () => {
    for (let i = 0; i < 40; i++) {
      const [x, y] = [i * 0.41, i * 0.77]
      expect(tileableFractalNoise(x + 5, y + 5, 5, 3, 4)).toBeCloseTo(tileableFractalNoise(x, y, 5, 3, 4), 9)
    }
  })

  test('stays inside [0, 1]', () => {
    for (let i = 0; i < 200; i++) {
      const value = tileableFractalNoise(i * 0.17, i * 0.53, 4, 9, 3)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })
})

describe('helpers', () => {
  test('clamp01 limits to the unit range', () => {
    expect([clamp01(-2), clamp01(0.4), clamp01(9)]).toEqual([0, 0.4, 1])
  })

  test('smoothstep hits both edges and the midpoint', () => {
    expect(smoothstep(0, 1, -1)).toBe(0)
    expect(smoothstep(0, 1, 2)).toBe(1)
    expect(smoothstep(0, 1, 0.5)).toBe(0.5)
  })
})

import { describe, expect, test } from 'vitest'
import { generateRockDetail } from '@/three/rock/generateRockDetail'

const options = { size: 128, seed: 4 }

describe('generateRockDetail', () => {
  const detail = generateRockDetail(options)

  test('creates one byte per texel', () => {
    expect(detail).toHaveLength(128 * 128)
  })

  test('is deterministic for a seed and different for another', () => {
    expect(generateRockDetail(options)).toEqual(detail)
    expect(generateRockDetail({ ...options, seed: 5 })).not.toEqual(detail)
  })

  test('uses a wide range of values, so it reads as relief rather than a flat tone', () => {
    const mean = detail.reduce((sum, value) => sum + value, 0) / detail.length
    const variance = detail.reduce((sum, value) => sum + (value - mean) ** 2, 0) / detail.length
    expect(Math.sqrt(variance)).toBeGreaterThan(25)
    expect(Math.max(...detail) - Math.min(...detail)).toBeGreaterThan(150)
  })

  test('has no parallel bands: rows vary no more than columns do', () => {
    // Stripes make one direction behave differently from the other. Noise has no preferred direction,
    // so across several seeds the row averages must wander about as much as the column averages.
    // (The old texture had sine strata along its rows: its row spread was about 1.7 times the columns'.)
    const { size } = options
    const spread = (values: number[]): number => {
      const mean = values.reduce((sum, value) => sum + value, 0) / values.length
      return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length)
    }
    const averageSpread = (byRow: boolean): number => {
      const seeds = [1, 2, 3, 4, 5, 6, 7, 8]
      const total = seeds.reduce((sum, seed) => {
        const texture = generateRockDetail({ size, seed })
        const means = Array.from({ length: size }, (_, line) => {
          let lineSum = 0
          for (let i = 0; i < size; i++) lineSum += byRow ? texture[line * size + i] : texture[i * size + line]
          return lineSum / size
        })
        return sum + spread(means)
      }, 0)
      return total / seeds.length
    }
    const ratio = averageSpread(true) / averageSpread(false)
    expect(ratio).toBeGreaterThan(0.8)
    expect(ratio).toBeLessThan(1.25)
  })

  test('tiles in both directions', () => {
    const { size } = options
    const difference = (a: number, b: number, byColumn: boolean): number => {
      let total = 0
      for (let i = 0; i < size; i++) {
        total += byColumn
          ? Math.abs(detail[i * size + a] - detail[i * size + b])
          : Math.abs(detail[a * size + i] - detail[b * size + i])
      }
      return total / size
    }
    expect(difference(size - 1, 0, true)).toBeLessThan(difference(0, 1, true) * 2 + 4)
    expect(difference(size - 1, 0, false)).toBeLessThan(difference(0, 1, false) * 2 + 4)
  })

  test.each([
    ['a texture that is too small', { size: 4 }],
    ['a non-integer size', { size: 64.5 }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => generateRockDetail({ ...options, ...overrides })).toThrow()
  })
})

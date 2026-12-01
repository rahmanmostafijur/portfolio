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

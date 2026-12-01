import { describe, expect, test } from 'vitest'
import { generateGround, type GroundOptions } from '@/three/ground/generateGround'

const options: GroundOptions = { size: 256, cells: 8, seed: 3 }
const pixelCount = options.size * options.size

describe('generateGround', () => {
  const ground = generateGround(options)

  test('creates one albedo byte and one height value per texel', () => {
    expect(ground.albedo).toHaveLength(pixelCount)
    expect(ground.height).toHaveLength(pixelCount)
  })

  test('is deterministic for the same seed and changes with another', () => {
    expect(generateGround(options).height).toEqual(ground.height)
    expect(generateGround({ ...options, seed: 4 }).height).not.toEqual(ground.height)
  })

  test('keeps heights inside 0..1, with deep cracks and raised plates', () => {
    let lowest = Infinity
    let highest = -Infinity
    for (const value of ground.height) {
      lowest = Math.min(lowest, value)
      highest = Math.max(highest, value)
    }
    expect(lowest).toBeGreaterThanOrEqual(0)
    expect(highest).toBeLessThanOrEqual(1)
    expect(lowest).toBeLessThan(0.05)
    expect(highest).toBeGreaterThan(0.7)
  })

  test('keeps cracks thin: only a few percent of the surface', () => {
    const crackShare = ground.height.filter((value) => value < 0.3).length / pixelCount
    expect(crackShare).toBeGreaterThan(0.01)
    expect(crackShare).toBeLessThan(0.2)
  })

  test('paints cracks much darker than the plates', () => {
    let crackTotal = 0
    let crackCount = 0
    let plateTotal = 0
    let plateCount = 0
    for (let i = 0; i < pixelCount; i++) {
      if (ground.height[i] < 0.15) {
        crackTotal += ground.albedo[i]
        crackCount++
      } else if (ground.height[i] > 0.8) {
        plateTotal += ground.albedo[i]
        plateCount++
      }
    }
    expect(crackCount).toBeGreaterThan(0)
    expect(plateCount).toBeGreaterThan(0)
    expect(crackTotal / crackCount).toBeLessThan((plateTotal / plateCount) * 0.5)
  })

  test('varies plate brightness, so the floor is not one flat colour', () => {
    const plateValues = new Set<number>()
    for (let i = 0; i < pixelCount; i++) if (ground.height[i] > 0.8) plateValues.add(ground.albedo[i])
    expect(plateValues.size).toBeGreaterThan(20)
  })

  test('tiles: the last column continues into the first like any neighbouring pair', () => {
    const { size } = options
    const columnDifference = (a: number, b: number): number => {
      let total = 0
      for (let y = 0; y < size; y++) total += Math.abs(ground.height[y * size + a] - ground.height[y * size + b])
      return total / size
    }
    expect(columnDifference(size - 1, 0)).toBeLessThan(columnDifference(0, 1) * 2 + 0.02)
  })

  test('tiles vertically too', () => {
    const { size } = options
    const rowDifference = (a: number, b: number): number => {
      let total = 0
      for (let x = 0; x < size; x++) total += Math.abs(ground.height[a * size + x] - ground.height[b * size + x])
      return total / size
    }
    expect(rowDifference(size - 1, 0)).toBeLessThan(rowDifference(0, 1) * 2 + 0.02)
  })

  test.each([
    ['a texture that is too small', { size: 4 }],
    ['a non-integer size', { size: 100.5 }],
    ['fewer than two cells', { cells: 1 }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => generateGround({ ...options, ...overrides })).toThrow()
  })
})

import { describe, expect, test } from 'vitest'
import { generateGround, hexToRgb, type GroundOptions } from '@/three/ground/generateGround'

const options: GroundOptions = {
  size: 128,
  cells: 6,
  seed: 3,
  dustRgb: [154, 106, 69],
  crackRgb: [36, 19, 10],
}

const pixelCount = options.size * options.size
const brightness = (color: Uint8ClampedArray, pixel: number): number =>
  color[pixel * 4] + color[pixel * 4 + 1] + color[pixel * 4 + 2]

describe('generateGround', () => {
  const ground = generateGround(options)

  test('creates one RGBA colour pixel and one height value per texel', () => {
    expect(ground.color).toHaveLength(pixelCount * 4)
    expect(ground.height).toHaveLength(pixelCount)
  })

  test('is fully opaque', () => {
    for (let i = 0; i < pixelCount; i++) expect(ground.color[i * 4 + 3]).toBe(255)
  })

  test('is deterministic for the same seed and changes with another', () => {
    expect(generateGround(options).height).toEqual(ground.height)
    expect(generateGround({ ...options, seed: 4 }).height).not.toEqual(ground.height)
  })

  test('has both deep cracks and raised plates', () => {
    expect(Math.min(...ground.height)).toBeLessThan(20)
    expect(Math.max(...ground.height)).toBeGreaterThan(200)
  })

  test('keeps cracks to a modest share of the surface', () => {
    const crackPixels = ground.height.filter((value) => value < 64).length
    const share = crackPixels / pixelCount
    expect(share).toBeGreaterThan(0.02)
    expect(share).toBeLessThan(0.3)
  })

  test('paints cracks darker than the dusty plates', () => {
    let darkest = 0
    let lightest = 0
    for (let i = 0; i < pixelCount; i++) {
      if (ground.height[i] < ground.height[darkest]) darkest = i
      if (ground.height[i] > ground.height[lightest]) lightest = i
    }
    expect(brightness(ground.color, darkest)).toBeLessThan(brightness(ground.color, lightest))
  })

  test('tiles: the last column continues into the first like any neighbouring pair', () => {
    const { size } = options
    const columnDifference = (a: number, b: number): number => {
      let total = 0
      for (let y = 0; y < size; y++) total += Math.abs(ground.height[y * size + a] - ground.height[y * size + b])
      return total / size
    }
    expect(columnDifference(size - 1, 0)).toBeLessThan(columnDifference(0, 1) * 2 + 2)
  })

  test.each([
    ['a texture that is too small', { size: 4 }],
    ['a non-integer size', { size: 100.5 }],
    ['fewer than two cells', { cells: 1 }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => generateGround({ ...options, ...overrides })).toThrow()
  })
})

describe('hexToRgb', () => {
  test('parses a six-digit hex colour', () => {
    expect(hexToRgb('#ff7a2e')).toEqual([255, 122, 46])
  })

  test('rejects anything else', () => {
    expect(() => hexToRgb('orange')).toThrow()
    expect(() => hexToRgb('#fff')).toThrow()
  })
})

import { describe, expect, test } from 'vitest'
import { heightToNormalMap } from '@/three/ground/heightToNormal'

const SIZE = 16
const pixel = (map: Uint8ClampedArray, x: number, y: number): number[] => {
  const index = (y * SIZE + x) * 3
  return [map[index], map[index + 1], map[index + 2]]
}
const fromFunction = (height: (x: number, y: number) => number): Float32Array => {
  const values = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) values[y * SIZE + x] = height(x, y)
  return values
}

describe('heightToNormalMap', () => {
  test('writes three bytes per pixel', () => {
    expect(heightToNormalMap(new Float32Array(SIZE * SIZE), SIZE, 4)).toHaveLength(SIZE * SIZE * 3)
  })

  test('turns a flat surface into the "straight up" colour', () => {
    const map = heightToNormalMap(new Float32Array(SIZE * SIZE).fill(0.4), SIZE, 4)
    expect(pixel(map, 5, 5)).toEqual([128, 128, 255])
  })

  test('tilts the normal away from a slope that rises to the right', () => {
    const map = heightToNormalMap(fromFunction((x) => x / SIZE), SIZE, 4)
    const [red, green] = pixel(map, 8, 8)
    expect(red).toBeLessThan(128)
    expect(green).toBe(128)
  })

  test('uses the image-space convention: a slope that rises downward raises the green channel', () => {
    const map = heightToNormalMap(fromFunction((_x, y) => y / SIZE), SIZE, 4)
    const [red, green] = pixel(map, 8, 8)
    expect(red).toBe(128)
    expect(green).toBeGreaterThan(128)
  })

  test('a stronger setting tilts the normal further', () => {
    const height = fromFunction((x) => x / SIZE)
    const gentle = pixel(heightToNormalMap(height, SIZE, 1), 8, 8)[0]
    const steep = pixel(heightToNormalMap(height, SIZE, 8), 8, 8)[0]
    expect(steep).toBeLessThan(gentle)
  })

  test('wraps around the edges, so a tiled texture has no seam', () => {
    // One bump in the top-left corner: its slope must show up at the opposite corner too
    const bump = new Float32Array(SIZE * SIZE)
    bump[0] = 1
    const map = heightToNormalMap(bump, SIZE, 4)
    expect(pixel(map, SIZE - 1, 0)[0]).not.toBe(128)
    expect(pixel(map, 0, SIZE - 1)[1]).not.toBe(128)
  })

  test.each([
    ['a size that does not match the data', () => heightToNormalMap(new Float32Array(10), SIZE, 4)],
    ['a negative strength', () => heightToNormalMap(new Float32Array(SIZE * SIZE), SIZE, -1)],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow()
  })
})

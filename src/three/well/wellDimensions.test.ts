import { describe, expect, test } from 'vitest'
import { wellDimensions, type WellShape } from '@/three/well/wellDimensions'

const shape: WellShape = {
  radius: 11,
  ringCount: 3,
  aspect: 1.6,
  ringGap: 1,
  floorClearance: 0.25,
}

describe('wellDimensions', () => {
  const dimensions = wellDimensions(35.2, shape)

  test('measures the screen width along the curved wall', () => {
    expect(dimensions.screenWidth).toBeCloseTo(11 * ((35.2 * Math.PI) / 180), 6)
  })

  test('keeps the screen at the requested aspect ratio, so images are not stretched', () => {
    expect(dimensions.screenWidth / dimensions.screenHeight).toBeCloseTo(1.6, 6)
  })

  test('stacks the rings upward, leaving the full gap between them', () => {
    const { ringCenters, screenHeight } = dimensions
    expect(ringCenters).toHaveLength(3)
    expect(ringCenters[0]).toBeCloseTo(0.25 + screenHeight / 2, 6)
    expect(ringCenters[1] - ringCenters[0]).toBeCloseTo(screenHeight + 1, 6)
    expect(ringCenters[2] - ringCenters[1]).toBeCloseTo(screenHeight + 1, 6)
  })

  test.each([
    ['a non-positive span', () => wellDimensions(0, shape)],
    ['a non-positive radius', () => wellDimensions(36, { ...shape, radius: 0 })],
    ['a non-positive aspect', () => wellDimensions(36, { ...shape, aspect: 0 })],
    ['no rings', () => wellDimensions(36, { ...shape, ringCount: 0 })],
    ['a fractional ring count', () => wellDimensions(36, { ...shape, ringCount: 2.5 })],
    ['panels touching (no gap between rings)', () => wellDimensions(36, { ...shape, ringGap: 0 })],
    ['a gap that is not a number', () => wellDimensions(36, { ...shape, ringGap: Number.NaN })],
    ['a negative floor clearance', () => wellDimensions(36, { ...shape, floorClearance: -1 })],
  ])('rejects %s', (_label, build) => {
    expect(build).toThrow()
  })
})

import { describe, expect, test } from 'vitest'
import { ringTilt } from '@/three/well/ringTilt'

describe('ringTilt', () => {
  test('does not tilt a ring at eye height', () => {
    expect(ringTilt(2, 2, 11, 1)).toBe(0)
  })

  test('tilts a ring above the viewer toward them, by the full angle at full strength', () => {
    // 11 above eye height at radius 11 is a 45 degree line of sight
    expect(ringTilt(13, 2, 11, 1)).toBeCloseTo(Math.PI / 4, 6)
  })

  test('scales the angle by the strength', () => {
    expect(ringTilt(13, 2, 11, 0.5)).toBeCloseTo(Math.PI / 8, 6)
    expect(ringTilt(13, 2, 11, 0)).toBe(0)
  })

  test('tilts higher rings more than lower ones', () => {
    expect(ringTilt(12.5, 2, 11, 0.5)).toBeGreaterThan(ringTilt(7.4, 2, 11, 0.5))
    expect(ringTilt(7.4, 2, 11, 0.5)).toBeGreaterThan(ringTilt(2.2, 2, 11, 0.5))
  })

  test('leans a ring below the viewer the other way', () => {
    expect(ringTilt(0, 2, 11, 1)).toBeLessThan(0)
  })

  test.each([
    ['a non-positive radius', () => ringTilt(5, 2, 0, 0.5)],
    ['a strength below 0', () => ringTilt(5, 2, 11, -0.1)],
    ['a strength above 1', () => ringTilt(5, 2, 11, 1.1)],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow()
  })
})

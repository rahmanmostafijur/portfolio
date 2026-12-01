import { describe, expect, test } from 'vitest'
import { lookAround, type LookAroundShape } from '@/three/character/lookAround'

const shape: LookAroundShape = {
  periodSeconds: 12,
  bodyYawDegrees: 9,
  headYawDegrees: 11,
  headLeadSeconds: 0.7,
  rampSeconds: 3,
}
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180
const times = (count: number, until: number): number[] => Array.from({ length: count + 1 }, (_, i) => (i / count) * until)

describe('lookAround', () => {
  test('starts at rest, looking straight ahead', () => {
    expect(lookAround(0, shape)).toEqual({ bodyYaw: 0, headYaw: 0 })
  })

  test('swings to both sides, and never past the configured angles', () => {
    const yaws = times(2000, 60).map((t) => lookAround(t, shape))
    const maxBody = Math.max(...yaws.map((y) => Math.abs(y.bodyYaw)))
    const maxHead = Math.max(...yaws.map((y) => Math.abs(y.headYaw)))
    expect(Math.max(...yaws.map((y) => y.bodyYaw))).toBeGreaterThan(toRadians(8.9))
    expect(Math.min(...yaws.map((y) => y.bodyYaw))).toBeLessThan(toRadians(-8.9))
    expect(maxBody).toBeLessThanOrEqual(toRadians(9) + 1e-9)
    expect(maxHead).toBeLessThanOrEqual(toRadians(11) + 1e-9)
  })

  test('repeats every period once the ease-in is over', () => {
    for (const t of [5, 7.3, 11.9]) {
      expect(lookAround(t + 12, shape).bodyYaw).toBeCloseTo(lookAround(t, shape).bodyYaw, 9)
      expect(lookAround(t + 24, shape).headYaw).toBeCloseTo(lookAround(t, shape).headYaw, 9)
    }
  })

  test('is slow: the body never turns faster than 10 degrees a second', () => {
    const step = 0.01
    let fastest = 0
    for (let t = 0; t < 40; t += step) {
      const change = Math.abs(lookAround(t + step, shape).bodyYaw - lookAround(t, shape).bodyYaw)
      fastest = Math.max(fastest, change / step)
    }
    expect(fastest).toBeLessThan(toRadians(10))
  })

  test('eases: it lingers at each extreme and moves fastest through the middle', () => {
    const speedAt = (t: number): number => Math.abs(lookAround(t + 0.01, shape).bodyYaw - lookAround(t - 0.01, shape).bodyYaw) / 0.02
    // Past the ease-in with a 12 s period: 15 s is the first extreme of the cycle (t = 3 s into it), 18 s the middle
    const atExtreme = speedAt(15)
    const throughMiddle = speedAt(18)
    expect(atExtreme).toBeLessThan(throughMiddle * 0.05)
  })

  test('has no jumps, including while easing in', () => {
    let previous = lookAround(0, shape)
    for (const t of times(4000, 20).slice(1)) {
      const current = lookAround(t, shape)
      expect(Math.abs(current.bodyYaw - previous.bodyYaw)).toBeLessThan(toRadians(0.1))
      expect(Math.abs(current.headYaw - previous.headYaw)).toBeLessThan(toRadians(0.1))
      previous = current
    }
  })

  test('the head leads the body in time', () => {
    // Once settled, the head's angle at time t equals what the body-shaped wave gives a moment later
    const t = 20
    const ratio = toRadians(11) / toRadians(9)
    const later = lookAround(t + shape.headLeadSeconds, shape).bodyYaw * ratio
    expect(lookAround(t, shape).headYaw).toBeCloseTo(later, 9)
  })

  test('with no ease-in time it is at full strength straight away', () => {
    const quick = { ...shape, rampSeconds: 0 }
    expect(lookAround(3, quick).bodyYaw).toBeCloseTo(toRadians(9), 9)
  })

  test.each([
    ['a zero period', { periodSeconds: 0 }],
    ['a negative period', { periodSeconds: -4 }],
    ['a negative ease-in', { rampSeconds: -1 }],
    ['a non-numeric lead', { headLeadSeconds: Number.NaN }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => lookAround(1, { ...shape, ...overrides })).toThrow()
  })
})

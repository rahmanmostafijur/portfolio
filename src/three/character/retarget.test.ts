import { Quaternion } from 'three'
import { describe, expect, test } from 'vitest'
import {
  angleBetween,
  crossfadeLoop,
  flattenHipsTranslation,
  loopMismatch,
  retargetRotation,
  retargetTrack,
  type Quat,
} from '@/three/character/retarget'

const IDENTITY: Quat = [0, 0, 0, 1]
const about = (axis: 'x' | 'y' | 'z', degrees: number): Quat => {
  const q = new Quaternion().setFromAxisAngle(
    { x: axis === 'x' ? 1 : 0, y: axis === 'y' ? 1 : 0, z: axis === 'z' ? 1 : 0 } as never,
    (degrees * Math.PI) / 180,
  )
  return [q.x, q.y, q.z, q.w]
}
const closeTo = (actual: Quat, expected: Quat): void => {
  // A quaternion and its negative are the same rotation
  expect(angleBetween(actual, expected)).toBeCloseTo(0, 3)
}

describe('angleBetween', () => {
  test('measures the rotation between two orientations in degrees', () => {
    expect(angleBetween(IDENTITY, about('y', 90))).toBeCloseTo(90, 4)
    expect(angleBetween(about('x', 30), about('x', 75))).toBeCloseTo(45, 4)
  })

  test('treats a quaternion and its negative as the same orientation', () => {
    expect(angleBetween([0, 0, 0, 1], [0, 0, 0, -1])).toBeCloseTo(0, 6)
  })
})

describe('retargetRotation', () => {
  test('puts the target in its own rest pose when the source is in its rest pose', () => {
    const sourceRest = about('x', 12)
    const targetRest = about('z', 25)
    closeTo(retargetRotation(sourceRest, sourceRest, targetRest), targetRest)
  })

  test('copies the source rotation unchanged when both rest poses match', () => {
    const rest = about('y', 40)
    const frame = about('x', 70)
    closeTo(retargetRotation(rest, frame, rest), frame)
  })

  test('applies the source change from rest on top of the target rest pose', () => {
    // Source rests at identity and turns 90 degrees about y; the target rests 90 degrees about x
    const result = retargetRotation(IDENTITY, about('y', 90), about('x', 90))
    const expected = new Quaternion(...about('x', 90)).multiply(new Quaternion(...about('y', 90)))
    closeTo(result, [expected.x, expected.y, expected.z, expected.w])
  })

  test('always returns a unit quaternion', () => {
    const [x, y, z, w] = retargetRotation(about('x', 17), about('y', 133), about('z', 61))
    expect(Math.hypot(x, y, z, w)).toBeCloseTo(1, 6)
  })
})

describe('retargetTrack', () => {
  test('retargets every frame of a flattened track', () => {
    const frames = [about('x', 10), about('x', 20), about('x', 30)]
    const values = Float32Array.from(frames.flat())
    const result = retargetTrack(IDENTITY, values, about('z', 45))
    expect(result).toHaveLength(12)
    for (let i = 0; i < 3; i++) {
      const expected = new Quaternion(...about('z', 45)).multiply(new Quaternion(...frames[i]))
      closeTo([result[i * 4], result[i * 4 + 1], result[i * 4 + 2], result[i * 4 + 3]], [
        expected.x,
        expected.y,
        expected.z,
        expected.w,
      ])
    }
  })
})

describe('flattenHipsTranslation', () => {
  test('keeps the height (scaled) and pins the horizontal position', () => {
    const walked = Float32Array.from([0, 0.9, 0, 0.1, 0.92, -0.2, 0.3, 0.88, -0.6])
    const flat = flattenHipsTranslation(walked, 0.5, -0.25, 2)
    expect(Array.from(flat)).toEqual([0.5, 1.8, -0.25, 0.5, 1.84, -0.25, 0.5, 1.76, -0.25].map((v) => expect.closeTo(v, 5)))
  })

  test('rejects data that is not whole xyz triples', () => {
    expect(() => flattenHipsTranslation(new Float32Array(4), 0, 0, 1)).toThrow()
  })
})

describe('loopMismatch', () => {
  test('is zero when the last frame returns to the first', () => {
    const track = Float32Array.from([...about('x', 0), ...about('x', 40), ...about('x', 0)])
    expect(loopMismatch([track])).toBeCloseTo(0, 4)
  })

  test('reports the biggest jump, in degrees, over all bones', () => {
    const calm = Float32Array.from([...about('x', 0), ...about('x', 5)])
    const jumpy = Float32Array.from([...about('y', 0), ...about('y', 30)])
    expect(loopMismatch([calm, jumpy])).toBeCloseTo(30, 3)
  })
})

describe('crossfadeLoop', () => {
  // A rotation that keeps turning: frame i is i degrees about y, so the clip ends nowhere near where it began
  const turning = (frames: number): Float32Array => Float32Array.from(Array.from({ length: frames }, (_, i) => about('y', i)).flat())
  const wrapJump = (track: Float32Array): number => {
    const n = track.length / 4
    return angleBetween(
      [track[(n - 1) * 4], track[(n - 1) * 4 + 1], track[(n - 1) * 4 + 2], track[(n - 1) * 4 + 3]],
      [track[0], track[1], track[2], track[3]],
    )
  }

  test('removes the blended frames from the length', () => {
    expect(crossfadeLoop(turning(60), 4, 10)).toHaveLength(50 * 4)
  })

  test('closes the gap between the last frame and the first to one ordinary step', () => {
    const original = turning(60)
    expect(wrapJump(original)).toBeCloseTo(59, 3)
    const looped = crossfadeLoop(original, 4, 10)
    // The wrap now steps like any two neighbouring frames (1 degree), not 59
    expect(wrapJump(looped)).toBeLessThan(1.5)
  })

  test('leaves the start of the clip untouched', () => {
    const original = turning(60)
    const looped = crossfadeLoop(original, 4, 10)
    closeTo([looped[0], looped[1], looped[2], looped[3]], [original[40], original[41], original[42], original[43]])
  })

  test('blends plain vectors too, such as hips height', () => {
    const heights = Float32Array.from({ length: 20 }, (_, i) => i)
    const looped = crossfadeLoop(heights, 1, 5)
    expect(looped).toHaveLength(15)
    expect(Math.abs(looped[14] - looped[0])).toBeLessThanOrEqual(1.01)
  })

  test.each([
    ['no blend frames', () => crossfadeLoop(new Float32Array(40), 4, 0)],
    ['a blend as long as the clip', () => crossfadeLoop(new Float32Array(40), 4, 10)],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow()
  })
})

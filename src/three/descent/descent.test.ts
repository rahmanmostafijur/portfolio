import { describe, expect, test } from 'vitest'
import {
  atmosphereStrength,
  cameraPose,
  damp,
  fogAt,
  glowStrength,
  scrollProgress,
  titleFade,
  type DescentShape,
} from '@/three/descent/descent'

const shape: DescentShape = {
  startHeight: 42,
  finalPosition: [0, 1.5, 6.5],
  target: [0, 2, 0],
}

const samples = (count: number): number[] => Array.from({ length: count + 1 }, (_, i) => i / count)
const finalPitch = Math.atan2(2 - 1.5, 6.5)

describe('cameraPose', () => {
  test('starts directly above the target, looking straight down', () => {
    const { position, pitchRadians } = cameraPose(0, shape)
    expect(position).toEqual([0, 42, 0])
    expect(pitchRadians).toBeCloseTo(-Math.PI / 2, 9)
  })

  test('ends exactly at the final pose, looking slightly up at the character', () => {
    const { position, pitchRadians } = cameraPose(1, shape)
    expect(position[0]).toBeCloseTo(0, 9)
    expect(position[1]).toBeCloseTo(1.5, 9)
    expect(position[2]).toBeCloseTo(6.5, 9)
    expect(pitchRadians).toBeCloseTo(finalPitch, 9)
    expect(pitchRadians).toBeGreaterThan(0)
  })

  test('clamps progress outside 0 to 1', () => {
    expect(cameraPose(-4, shape)).toEqual(cameraPose(0, shape))
    expect(cameraPose(9, shape)).toEqual(cameraPose(1, shape))
  })

  test('only ever descends, backs away and tilts up: a steady, reversible path', () => {
    let previous = cameraPose(0, shape)
    for (const t of samples(400).slice(1)) {
      const pose = cameraPose(t, shape)
      expect(pose.position[1]).toBeLessThanOrEqual(previous.position[1] + 1e-9)
      expect(pose.position[2]).toBeGreaterThanOrEqual(previous.position[2] - 1e-9)
      expect(pose.pitchRadians).toBeGreaterThanOrEqual(previous.pitchRadians - 1e-9)
      previous = pose
    }
  })

  test('has no jumps: small steps in progress give small steps in position and angle', () => {
    let previous = cameraPose(0, shape)
    for (const t of samples(400).slice(1)) {
      const pose = cameraPose(t, shape)
      const step = Math.hypot(
        pose.position[0] - previous.position[0],
        pose.position[1] - previous.position[1],
        pose.position[2] - previous.position[2],
      )
      expect(step).toBeLessThan(0.5)
      expect(Math.abs(pose.pitchRadians - previous.pitchRadians)).toBeLessThan((2 * Math.PI) / 180)
      previous = pose
    }
  })

  test('always faces the target, so the character stays framed all the way down', () => {
    for (const t of samples(50)) {
      const { position, pitchRadians } = cameraPose(t, shape)
      // The camera looks toward -z, tilted by the pitch
      const forward = [0, Math.sin(pitchRadians), -Math.cos(pitchRadians)]
      const toTarget = [shape.target[0] - position[0], shape.target[1] - position[1], shape.target[2] - position[2]]
      const length = Math.hypot(...toTarget)
      expect(forward[1]).toBeCloseTo(toTarget[1] / length, 6)
      expect(forward[2]).toBeCloseTo(toTarget[2] / length, 6)
    }
  })

  test('never passes through the character on the way down', () => {
    // The character stands on the axis and is about 3.3 tall: stay well clear of that column
    for (const t of samples(400)) {
      const [x, y, z] = cameraPose(t, shape).position
      if (y < 3.6) expect(Math.hypot(x, z)).toBeGreaterThan(2)
    }
  })

  test('stays inside the ring of screens', () => {
    for (const t of samples(100)) {
      const [x, , z] = cameraPose(t, shape).position
      expect(Math.hypot(x, z)).toBeLessThanOrEqual(6.5 + 1e-9)
    }
  })
})

describe('fogAt', () => {
  const top = { near: 40, far: 140 }
  const bottom = { near: 2, far: 30 }

  test('uses the wide fog at the top and the close fog at the bottom', () => {
    expect(fogAt(0, top, bottom)).toEqual(top)
    expect(fogAt(1, top, bottom)).toEqual(bottom)
  })

  test('closes in steadily between the two', () => {
    let previous = fogAt(0, top, bottom)
    for (const t of samples(100).slice(1)) {
      const fog = fogAt(t, top, bottom)
      expect(fog.far).toBeLessThanOrEqual(previous.far + 1e-9)
      expect(fog.near).toBeLessThanOrEqual(previous.near + 1e-9)
      previous = fog
    }
  })

  test('clamps progress outside 0 to 1', () => {
    expect(fogAt(-1, top, bottom)).toEqual(top)
    expect(fogAt(2, top, bottom)).toEqual(bottom)
  })
})

describe('damp', () => {
  test('does not move when no time has passed', () => {
    expect(damp(0.2, 0.9, 6, 0)).toBe(0.2)
  })

  test('moves toward the target without overshooting', () => {
    const next = damp(0, 1, 6, 1 / 60)
    expect(next).toBeGreaterThan(0)
    expect(next).toBeLessThan(1)
  })

  test('arrives at the target after a long time', () => {
    expect(damp(0, 1, 6, 10)).toBeCloseTo(1, 9)
  })

  test('is independent of the frame rate: two half steps equal one whole step', () => {
    const whole = damp(0, 1, 6, 0.2)
    const halves = damp(damp(0, 1, 6, 0.1), 1, 6, 0.1)
    expect(halves).toBeCloseTo(whole, 9)
  })

  test('moves downward just as well', () => {
    expect(damp(1, 0, 6, 0.1)).toBeLessThan(1)
  })
})

describe('scrollProgress', () => {
  test('is the share of the scrollable distance travelled', () => {
    // 4000 px tall content in a 1000 px window can scroll 3000 px
    expect(scrollProgress(0, 4000, 1000)).toBe(0)
    expect(scrollProgress(1500, 4000, 1000)).toBe(0.5)
    expect(scrollProgress(3000, 4000, 1000)).toBe(1)
  })

  test('clamps overscroll bounce', () => {
    expect(scrollProgress(-40, 4000, 1000)).toBe(0)
    expect(scrollProgress(3100, 4000, 1000)).toBe(1)
  })

  test('is zero when there is nothing to scroll', () => {
    expect(scrollProgress(0, 1000, 1000)).toBe(0)
    expect(scrollProgress(0, 800, 1000)).toBe(0)
  })
})

describe('glowStrength', () => {
  test('is off while looking down, where a camera-facing glow would slice through the floor', () => {
    expect(glowStrength(0, 0.65, 0.95)).toBe(0)
    expect(glowStrength(0.65, 0.65, 0.95)).toBe(0)
  })

  test('is at full strength once the camera is nearly level', () => {
    expect(glowStrength(0.95, 0.65, 0.95)).toBe(1)
    expect(glowStrength(1, 0.65, 0.95)).toBe(1)
  })

  test('rises steadily in between', () => {
    let previous = 0
    for (const t of samples(100)) {
      const strength = glowStrength(t, 0.65, 0.95)
      expect(strength).toBeGreaterThanOrEqual(previous - 1e-9)
      previous = strength
    }
    expect(glowStrength(0.8, 0.65, 0.95)).toBeCloseTo(0.5, 6)
  })

  test.each([
    ['an end before the start', () => glowStrength(0.5, 0.9, 0.5)],
    ['an empty range', () => glowStrength(0.5, 0.7, 0.7)],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow()
  })
})

describe('atmosphereStrength', () => {
  test('is at full strength while looking down, where it is what lights the gaps and the floor', () => {
    expect(atmosphereStrength(0, 0.6, 0.95)).toBe(1)
    expect(atmosphereStrength(0.6, 0.6, 0.95)).toBe(1)
  })

  test('is gone once the camera is nearly level, where the glows behind the character take over', () => {
    expect(atmosphereStrength(0.95, 0.6, 0.95)).toBe(0)
    expect(atmosphereStrength(1, 0.6, 0.95)).toBe(0)
  })

  test('fades steadily in between', () => {
    let previous = 1
    for (const t of samples(100)) {
      const strength = atmosphereStrength(t, 0.6, 0.95)
      expect(strength).toBeLessThanOrEqual(previous + 1e-9)
      previous = strength
    }
    expect(atmosphereStrength(0.775, 0.6, 0.95)).toBeCloseTo(0.5, 6)
  })

  test('crosses over with the glows: together they always add up to one', () => {
    for (const t of samples(100)) {
      const total = atmosphereStrength(t, 0.65, 0.95) + glowStrength(t, 0.65, 0.95)
      expect(total).toBeCloseTo(1, 9)
    }
  })

  test('rejects an end before the start', () => {
    expect(() => atmosphereStrength(0.5, 0.9, 0.5)).toThrow()
  })
})

describe('titleFade', () => {
  test('is fully visible at the top', () => {
    expect(titleFade(0, 0.2)).toEqual({ opacity: 1, scale: 1 })
  })

  test('is gone once the fade distance is passed', () => {
    expect(titleFade(0.2, 0.2).opacity).toBe(0)
    expect(titleFade(0.9, 0.2).opacity).toBe(0)
  })

  test('fades steadily and swells slightly as it goes', () => {
    let previous = titleFade(0, 0.2)
    for (const t of samples(100).slice(1)) {
      const fade = titleFade(t, 0.2)
      expect(fade.opacity).toBeLessThanOrEqual(previous.opacity + 1e-9)
      expect(fade.scale).toBeGreaterThanOrEqual(previous.scale - 1e-9)
      previous = fade
    }
    expect(previous.scale).toBeGreaterThan(1)
  })

  test.each([
    ['a zero fade distance', () => titleFade(0.1, 0)],
    ['a fade distance above 1', () => titleFade(0.1, 1.5)],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow()
  })
})

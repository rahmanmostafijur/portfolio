import { describe, expect, test } from 'vitest'
import { sampleGradient, type GradientStop } from '@/three/procedural/gradient'

const stops: GradientStop[] = [
  { at: 0, rgb: [0, 0, 0] },
  { at: 0.5, rgb: [1, 0.5, 0] },
  { at: 1, rgb: [1, 1, 1] },
]

describe('sampleGradient', () => {
  test('returns each stop exactly at its position', () => {
    expect(sampleGradient(stops, 0)).toEqual([0, 0, 0])
    expect(sampleGradient(stops, 0.5)).toEqual([1, 0.5, 0])
    expect(sampleGradient(stops, 1)).toEqual([1, 1, 1])
  })

  test('blends linearly between neighbouring stops', () => {
    const [r, g, b] = sampleGradient(stops, 0.25)
    expect(r).toBeCloseTo(0.5, 6)
    expect(g).toBeCloseTo(0.25, 6)
    expect(b).toBeCloseTo(0, 6)
    expect(sampleGradient(stops, 0.75)[2]).toBeCloseTo(0.5, 6)
  })

  test('holds the end colours outside the range', () => {
    expect(sampleGradient(stops, -3)).toEqual([0, 0, 0])
    expect(sampleGradient(stops, 9)).toEqual([1, 1, 1])
  })

  test('works with a single stop', () => {
    expect(sampleGradient([{ at: 0.3, rgb: [0.2, 0.4, 0.6] }], 0.9)).toEqual([0.2, 0.4, 0.6])
  })

  test('allows a hard edge where two stops share a position', () => {
    const edge: GradientStop[] = [
      { at: 0, rgb: [0, 0, 0] },
      { at: 0.5, rgb: [0, 0, 0] },
      { at: 0.5, rgb: [1, 1, 1] },
      { at: 1, rgb: [1, 1, 1] },
    ]
    expect(sampleGradient(edge, 0.49)).toEqual([0, 0, 0])
    expect(sampleGradient(edge, 0.51)).toEqual([1, 1, 1])
    expect(Number.isFinite(sampleGradient(edge, 0.5)[0])).toBe(true)
  })

  test.each([
    ['no stops', () => sampleGradient([], 0.5)],
    [
      'stops out of order',
      () =>
        sampleGradient(
          [
            { at: 1, rgb: [0, 0, 0] },
            { at: 0, rgb: [1, 1, 1] },
          ],
          0.5,
        ),
    ],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow()
  })
})

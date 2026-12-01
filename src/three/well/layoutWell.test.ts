import { describe, expect, test } from 'vitest'
import {
  angularDistance,
  findConflicts,
  layoutWell,
  type WellLayout,
  type WellLayoutOptions,
} from '@/three/well/layoutWell'
import { hash01 } from '@/three/procedural/noise'

const baseOptions: WellLayoutOptions = {
  viewsPerProject: Array(9).fill(3),
  ringCount: 3,
  maxSpanDegrees: 45,
  fill: 0.9,
  startAngleDegrees: 180,
}

/** Nine projects whose view counts add up to `total` (2 or 3 each when total is 18..27) */
function viewsAddingTo(total: number): number[] {
  const views = Array<number>(9).fill(2)
  for (let i = 0; i < total - 18; i++) views[i] += 1
  return views
}

const layoutFor = (viewsPerProject: number[]): WellLayout => layoutWell({ ...baseOptions, viewsPerProject })

const screensInRing = (layout: WellLayout, ring: number) => layout.screens.filter((screen) => screen.ring === ring)

describe('layoutWell: the 27-screen case (9 projects x 3 views)', () => {
  const layout = layoutWell(baseOptions)

  test('places every view of every project exactly once', () => {
    const keys = layout.screens.map((screen) => `${screen.projectIndex}:${screen.viewIndex}`)
    expect(new Set(keys).size).toBe(27)
    expect(keys).toHaveLength(27)
  })

  test('fills three rings of nine', () => {
    expect(layout.ringCounts).toEqual([9, 9, 9])
  })

  test('gives each screen a 36 degree span inside a 40 degree slot', () => {
    expect(layout.spanDegrees).toBeCloseTo(36, 5)
  })

  test('puts one view of each project on every ring', () => {
    for (let ring = 0; ring < 3; ring++) {
      const projects = screensInRing(layout, ring).map((screen) => screen.projectIndex)
      expect([...projects].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    }
  })

  test('offsets the middle ring by half a slot, like bricks', () => {
    const angles = (ring: number) =>
      screensInRing(layout, ring)
        .map((screen) => screen.centerAngleDegrees)
        .sort((a, b) => a - b)
    const lower = angles(0)
    const middle = angles(1)
    middle.forEach((angle, i) => {
      expect(angularDistance(angle, lower[i])).toBeCloseTo(20, 5)
    })
    angles(2).forEach((angle, i) => expect(angularDistance(angle, lower[i])).toBeCloseTo(0, 5))
  })

  test('starts the lowest ring at the requested angle', () => {
    const first = screensInRing(layout, 0).find((screen) => screen.slot === 0)
    expect(first?.centerAngleDegrees).toBeCloseTo(180, 5)
  })

  test('is deterministic', () => {
    expect(layoutWell(baseOptions)).toEqual(layout)
  })
})

describe('layoutWell: any total from 18 to 27 screens', () => {
  const totals = Array.from({ length: 10 }, (_, i) => 18 + i)

  test.each(totals)('%i screens: spans stay within 35-45 degrees and rings stay balanced', (total) => {
    const layout = layoutFor(viewsAddingTo(total))
    expect(layout.screens).toHaveLength(total)
    expect(layout.spanDegrees).toBeGreaterThanOrEqual(35)
    expect(layout.spanDegrees).toBeLessThanOrEqual(45)
    const sizes = layout.ringCounts
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(total)
  })

  test.each(totals)('%i screens: no project ever touches itself', (total) => {
    expect(findConflicts(layoutFor(viewsAddingTo(total)))).toEqual([])
  })

  test.each(totals)('%i screens: screens in a ring never overlap', (total) => {
    const layout = layoutFor(viewsAddingTo(total))
    for (let ring = 0; ring < 3; ring++) {
      const angles = screensInRing(layout, ring).map((screen) => screen.centerAngleDegrees)
      angles.forEach((angle, i) => {
        const next = angles[(i + 1) % angles.length]
        expect(angularDistance(angle, next)).toBeGreaterThanOrEqual(layout.spanDegrees)
      })
    }
  })
})

describe('layoutWell: uneven view counts', () => {
  test.each([
    ['mixed 3 and 2', [3, 2, 3, 2, 3, 2, 3, 2, 3]],
    ['front-loaded', [3, 3, 3, 3, 3, 2, 2, 2, 2]],
    ['back-loaded', [2, 2, 2, 2, 3, 3, 3, 3, 3]],
    ['one project with more views', [3, 2, 2, 2, 2, 2, 2, 2, 2]],
  ])('%s keeps every project apart', (_label, views) => {
    expect(findConflicts(layoutFor(views))).toEqual([])
  })
})

describe('layoutWell: any realistic mix of 1 to 3 views per project', () => {
  /** Deterministic stand-in for "whatever view counts the data ends up with" */
  function randomViews(seed: number): number[] {
    const projectCount = 6 + Math.floor(hash01(seed, 0, 1) * 7)
    return Array.from({ length: projectCount }, (_, i) => 1 + Math.floor(hash01(seed, i + 1, 2) * 3))
  }
  const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0)
  const cases = Array.from({ length: 600 }, (_, seed) => randomViews(seed)).filter(
    (views) => sum(views) >= 18 && sum(views) <= 27,
  )

  test('the sample covers a meaningful number of cases', () => {
    expect(cases.length).toBeGreaterThan(100)
  })

  test('never leaves a project next to itself', () => {
    for (const views of cases) {
      expect({ views, conflicts: findConflicts(layoutFor(views)).length }).toEqual({ views, conflicts: 0 })
    }
  })

  test('keeps rings balanced and places every view once', () => {
    for (const views of cases) {
      const layout = layoutFor(views)
      const sizes = layout.ringCounts
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
      const keys = new Set(layout.screens.map((screen) => `${screen.projectIndex}:${screen.viewIndex}`))
      expect(keys.size).toBe(sum(views))
    }
  })

  test.each([
    ['seven per ring, uneven', [3, 1, 3, 2, 3, 3, 3, 1, 2]],
    ['mixed 1 to 3', [1, 2, 3, 3, 2, 3, 2, 2, 1]],
    ['eight projects', [3, 3, 1, 3, 1, 1, 3, 3]],
  ])('handles the case that used to fail: %s', (_label, views) => {
    expect(findConflicts(layoutFor(views))).toEqual([])
  })

  test('reports its own conflicts on the result, so a bad arrangement is never silent', () => {
    const layout = layoutFor([3, 3, 3, 3, 3, 3, 3, 3, 3])
    expect(layout.conflicts).toEqual(findConflicts(layout))
  })
})

describe('findConflicts', () => {
  test('reports two views of one project placed side by side', () => {
    const layout = layoutWell({ ...baseOptions, viewsPerProject: [3, 3, 3], ringCount: 1 })
    const ordered = [...layout.screens].sort((a, b) => a.slot - b.slot)
    const forced: WellLayout = {
      ...layout,
      screens: ordered.map((screen, i) => ({ ...screen, projectIndex: i < 2 ? 0 : screen.projectIndex })),
    }
    expect(findConflicts(forced).length).toBeGreaterThan(0)
  })
})

describe('layoutWell: validation', () => {
  test.each([
    ['no rings', { ringCount: 0 }],
    ['fewer screens than rings', { viewsPerProject: [1, 1], ringCount: 3 }],
    ['a negative view count', { viewsPerProject: [3, -1, 3] }],
    ['a fractional view count', { viewsPerProject: [3, 1.5, 3] }],
    ['a fill above 1', { fill: 1.2 }],
    ['a non-positive max span', { maxSpanDegrees: 0 }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => layoutWell({ ...baseOptions, ...overrides })).toThrow()
  })
})

describe('angularDistance', () => {
  test('takes the short way around the circle', () => {
    expect(angularDistance(350, 10)).toBeCloseTo(20, 5)
    expect(angularDistance(10, 350)).toBeCloseTo(20, 5)
    expect(angularDistance(90, 90)).toBe(0)
    expect(angularDistance(0, 180)).toBeCloseTo(180, 5)
  })
})

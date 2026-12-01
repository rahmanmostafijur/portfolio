// Decides where each project view sits on the rings that line the well. Pure maths in degrees,
// no three.js: Well.tsx turns the result into curved screens.
//
// Angles run around the well's vertical axis, measured from +z toward +x (the same direction
// three.js uses for cylinder geometry). Ring 0 is the lowest ring.
//
// The rules (from the design brief):
//  - every view of every project gets exactly one screen
//  - screens are spread over the rings as evenly as possible, each spanning at most `maxSpanDegrees`
//  - alternate rings are shifted by half a slot, like bricks
//  - views of one project are never side by side on a ring, and never touch the same project on the
//    ring below, so a project's views end up on different rings or well apart on the same one
//
// How: a project's views are dealt onto *different* rings (so a ring can only hold a project twice
// when it has more views than there are rings). Each ring is then ordered, and rotated, so that
// nothing touches the ring below. If no arrangement is perfect the leftovers are listed in
// `layout.conflicts` rather than hidden.

import { hash01 } from '@/three/procedural/noise'

export interface WellLayoutOptions {
  /** How many views each project has, in project order */
  viewsPerProject: readonly number[]
  ringCount: number
  /** Widest a screen may be, in degrees of arc */
  maxSpanDegrees: number
  /** Share of its slot a screen fills (0 to 1); the rest is the gap between neighbours */
  fill: number
  /** Where slot 0 of the lowest ring is centred */
  startAngleDegrees: number
}

export interface WellScreen {
  projectIndex: number
  viewIndex: number
  ring: number
  /** Position within the ring, counted from the ring's first slot */
  slot: number
  centerAngleDegrees: number
}

export interface WellConflict {
  kind: 'same-ring' | 'neighbouring-rings'
  a: WellScreen
  b: WellScreen
}

export interface WellLayout {
  screens: WellScreen[]
  /** Number of screens on each ring, lowest first */
  ringCounts: number[]
  /** Arc width of every screen; the same everywhere so every screen keeps one aspect ratio */
  spanDegrees: number
  /** Places where a project sits next to itself. Empty means the layout is clean. */
  conflicts: WellConflict[]
}

interface ViewRef {
  projectIndex: number
  viewIndex: number
}

const FULL_TURN = 360
/** Extra orderings tried per ring, beyond the natural one and its mirror image, before accepting leftovers */
const SHUFFLE_ATTEMPTS = 60
const SHUFFLE_SEED = 17

const normalizeDegrees = (angle: number): number => ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN

/** Shortest angle between two directions, 0 to 180 */
export function angularDistance(a: number, b: number): number {
  const difference = Math.abs(normalizeDegrees(a) - normalizeDegrees(b))
  return Math.min(difference, FULL_TURN - difference)
}

function assertValid(options: WellLayoutOptions): void {
  const { viewsPerProject, ringCount, maxSpanDegrees, fill } = options
  if (!Number.isInteger(ringCount) || ringCount < 1) throw new Error('The well needs at least one ring')
  if (!viewsPerProject.every((count) => Number.isInteger(count) && count >= 0)) {
    throw new Error('Each project needs a whole, non-negative number of views')
  }
  const total = viewsPerProject.reduce((sum, count) => sum + count, 0)
  if (total < ringCount) throw new Error('There are fewer screens than rings')
  if (!(fill > 0 && fill <= 1)) throw new Error('Fill must be above 0 and at most 1')
  if (!(maxSpanDegrees > 0)) throw new Error('The maximum span must be positive')
}

/**
 * Deals every view onto a ring. A project's views go to different rings (the emptiest ones), so a
 * ring never holds the same project twice unless the project has more views than there are rings.
 * Projects with the most views are dealt first, while every ring still has room. Within a project the
 * first view lands on the lowest available ring, so first views gather at eye level.
 */
function dealOntoRings(viewsPerProject: readonly number[], ringCount: number): ViewRef[][] {
  const rings: ViewRef[][] = Array.from({ length: ringCount }, () => [])
  const projectOrder = viewsPerProject
    .map((views, projectIndex) => ({ views, projectIndex }))
    .filter(({ views }) => views > 0)
    .sort((a, b) => b.views - a.views || a.projectIndex - b.projectIndex)

  for (const { views, projectIndex } of projectOrder) {
    let usedRings = new Set<number>()
    for (let viewIndex = 0; viewIndex < views; viewIndex++) {
      if (usedRings.size === ringCount) usedRings = new Set()
      let target = -1
      for (let ring = 0; ring < ringCount; ring++) {
        if (usedRings.has(ring)) continue
        if (target === -1 || rings[ring].length < rings[target].length) target = ring
      }
      usedRings.add(target)
      rings[target].push({ projectIndex, viewIndex })
    }
  }
  return rings.map(naturalOrder)
}

/**
 * Orders a ring's views by project, with a project's repeat appearances pushed a full round later,
 * so repeats (only possible with more views than rings) are as far apart as the ring allows.
 */
function naturalOrder(entries: ViewRef[]): ViewRef[] {
  const seen = new Map<number, number>()
  return entries
    .map((entry) => {
      const round = seen.get(entry.projectIndex) ?? 0
      seen.set(entry.projectIndex, round + 1)
      return { entry, round }
    })
    .sort((a, b) => a.round - b.round || a.entry.projectIndex - b.entry.projectIndex)
    .map(({ entry }) => entry)
}

/** Centre angle of every slot on a ring. Odd rings are shifted by half a slot (the brick offset). */
function slotAngles(ring: number, count: number, startAngleDegrees: number): number[] {
  const slotWidth = FULL_TURN / count
  const brickOffset = (ring % 2) * (slotWidth / 2)
  return Array.from({ length: count }, (_, slot) => normalizeDegrees(startAngleDegrees + brickOffset + slot * slotWidth))
}

const rotate = <T>(items: T[], shift: number): T[] => items.map((_, i) => items[(i + shift) % items.length])

/** Deterministic shuffle (seeded hash, Fisher-Yates), so the same data always gives the same layout. */
function shuffled<T>(items: T[], attempt: number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(hash01(attempt, i, SHUFFLE_SEED) * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/** Number of neighbouring pairs (around the ring) that are the same project. */
function sameRingPairs(entries: ViewRef[]): number {
  if (entries.length < 2) return 0
  let pairs = 0
  entries.forEach((entry, i) => {
    if (entry.projectIndex === entries[(i + 1) % entries.length].projectIndex) pairs++
  })
  return pairs
}

/** How many screens of `entries` would sit next to the same project on the ring below. */
function touchesBelow(entries: ViewRef[], angles: number[], below: WellScreen[], spanDegrees: number): number {
  let touching = 0
  entries.forEach((entry, i) => {
    for (const other of below) {
      if (other.projectIndex === entry.projectIndex && angularDistance(angles[i], other.centerAngleDegrees) < spanDegrees) {
        touching++
      }
    }
  })
  return touching
}

/**
 * Picks the ordering and rotation of a ring that causes the fewest clashes, with the ring below and
 * within itself. The natural order and the smallest rotation win ties, so tidy data stays tidy.
 */
function bestArrangement(entries: ViewRef[], angles: number[], below: WellScreen[], spanDegrees: number): ViewRef[] {
  const candidates = [
    entries,
    [...entries].reverse(),
    ...Array.from({ length: SHUFFLE_ATTEMPTS }, (_, attempt) => shuffled(entries, attempt)),
  ]
  let best = entries
  let fewest = Infinity
  for (const ordering of candidates) {
    for (let shift = 0; shift < ordering.length; shift++) {
      const arranged = rotate(ordering, shift)
      const clashes = touchesBelow(arranged, angles, below, spanDegrees) + sameRingPairs(arranged)
      if (clashes < fewest) {
        fewest = clashes
        best = arranged
        if (clashes === 0) return best
      }
    }
  }
  return best
}

export function layoutWell(options: WellLayoutOptions): WellLayout {
  assertValid(options)
  const { viewsPerProject, ringCount, maxSpanDegrees, fill, startAngleDegrees } = options

  const rings = dealOntoRings(viewsPerProject, ringCount)
  const ringCounts = rings.map((ring) => ring.length)
  const spanDegrees = Math.min(maxSpanDegrees, (fill * FULL_TURN) / Math.max(...ringCounts))

  const screens: WellScreen[] = []
  let below: WellScreen[] = []

  rings.forEach((entries, ring) => {
    const angles = slotAngles(ring, entries.length, startAngleDegrees)
    const arranged = ring === 0 ? entries : bestArrangement(entries, angles, below, spanDegrees)
    below = arranged.map((entry, slot) => ({ ...entry, ring, slot, centerAngleDegrees: angles[slot] }))
    screens.push(...below)
  })

  const layout = { screens, ringCounts, spanDegrees }
  return { ...layout, conflicts: findConflicts(layout) }
}

/** Lists every place where a project sits next to itself; an empty list means the layout is clean. */
export function findConflicts(layout: Pick<WellLayout, 'screens' | 'ringCounts' | 'spanDegrees'>): WellConflict[] {
  const conflicts: WellConflict[] = []
  const byRing = layout.ringCounts.map((_, ring) =>
    layout.screens.filter((screen) => screen.ring === ring).sort((a, b) => a.slot - b.slot),
  )

  byRing.forEach((screens, ring) => {
    if (screens.length > 1) {
      screens.forEach((a, i) => {
        const b = screens[(i + 1) % screens.length]
        if (a.projectIndex === b.projectIndex && a !== b) conflicts.push({ kind: 'same-ring', a, b })
      })
    }
    const above = byRing[ring + 1] ?? []
    for (const a of screens) {
      for (const b of above) {
        if (a.projectIndex === b.projectIndex && angularDistance(a.centerAngleDegrees, b.centerAngleDegrees) < layout.spanDegrees) {
          conflicts.push({ kind: 'neighbouring-rings', a, b })
        }
      }
    }
  })

  return conflicts
}

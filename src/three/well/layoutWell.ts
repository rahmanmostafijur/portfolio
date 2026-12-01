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

export interface WellLayout {
  screens: WellScreen[]
  /** Number of screens on each ring, lowest first */
  ringCounts: number[]
  /** Arc width of every screen; the same everywhere so every screen keeps one aspect ratio */
  spanDegrees: number
}

export interface WellConflict {
  kind: 'same-ring' | 'neighbouring-rings'
  a: WellScreen
  b: WellScreen
}

interface ViewRef {
  projectIndex: number
  viewIndex: number
}

const FULL_TURN = 360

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
 * First view of every project, then second view of every project, and so on. Walking the list in
 * this order keeps a project's views far apart, and neighbours in the list are different projects.
 */
function roundRobinOrder(viewsPerProject: readonly number[]): ViewRef[] {
  const order: ViewRef[] = []
  const mostViews = Math.max(...viewsPerProject)
  for (let viewIndex = 0; viewIndex < mostViews; viewIndex++) {
    viewsPerProject.forEach((count, projectIndex) => {
      if (count > viewIndex) order.push({ projectIndex, viewIndex })
    })
  }
  return order
}

/** Splits a list into `ringCount` consecutive chunks whose sizes differ by at most one. */
function splitIntoRings(order: ViewRef[], ringCount: number): ViewRef[][] {
  const baseSize = Math.floor(order.length / ringCount)
  const largerRings = order.length % ringCount
  const rings: ViewRef[][] = []
  let start = 0
  for (let ring = 0; ring < ringCount; ring++) {
    const size = baseSize + (ring < largerRings ? 1 : 0)
    rings.push(order.slice(start, start + size))
    start += size
  }
  return rings
}

/** Centre angle of every slot on a ring. Odd rings are shifted by half a slot (the brick offset). */
function slotAngles(ring: number, count: number, startAngleDegrees: number): number[] {
  const slotWidth = FULL_TURN / count
  const brickOffset = (ring % 2) * (slotWidth / 2)
  return Array.from({ length: count }, (_, slot) => normalizeDegrees(startAngleDegrees + brickOffset + slot * slotWidth))
}

const rotate = <T>(items: T[], shift: number): T[] => items.map((_, i) => items[(i + shift) % items.length])

/** How many screens of `entries` would sit next to the same project on the ring below. */
function touchesBelow(
  entries: ViewRef[],
  angles: number[],
  below: WellScreen[],
  spanDegrees: number,
): number {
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

export function layoutWell(options: WellLayoutOptions): WellLayout {
  assertValid(options)
  const { viewsPerProject, ringCount, maxSpanDegrees, fill, startAngleDegrees } = options

  const rings = splitIntoRings(roundRobinOrder(viewsPerProject), ringCount)
  const ringCounts = rings.map((ring) => ring.length)
  const spanDegrees = Math.min(maxSpanDegrees, (fill * FULL_TURN) / Math.max(...ringCounts))

  const screens: WellScreen[] = []
  let below: WellScreen[] = []

  rings.forEach((entries, ring) => {
    const angles = slotAngles(ring, entries.length, startAngleDegrees)

    // Turn the ring just far enough that no screen sits next to the same project on the ring below
    let bestShift = 0
    if (ring > 0) {
      let fewestTouching = Infinity
      for (let shift = 0; shift < entries.length && fewestTouching > 0; shift++) {
        const touching = touchesBelow(rotate(entries, shift), angles, below, spanDegrees)
        if (touching < fewestTouching) {
          fewestTouching = touching
          bestShift = shift
        }
      }
    }

    below = rotate(entries, bestShift).map((entry, slot) => ({
      ...entry,
      ring,
      slot,
      centerAngleDegrees: angles[slot],
    }))
    screens.push(...below)
  })

  return { screens, ringCounts, spanDegrees }
}

/** Lists every place where a project sits next to itself; an empty list means the layout is clean. */
export function findConflicts(layout: WellLayout): WellConflict[] {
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

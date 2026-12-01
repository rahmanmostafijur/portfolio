// Turns the layout's angles into world sizes: how big each screen is and how high each ring sits.
// Pure numbers, no three.js, so the maths is unit-tested.

export interface WellShape {
  /** Radius of the cylinder the screens curve around */
  radius: number
  ringCount: number
  /** Screen width divided by height; 1.6 is 16:10 */
  aspect: number
  /** Clear vertical space between neighbouring rings, so light shows through */
  ringGap: number
  /** Space between the floor and the lowest ring */
  floorClearance: number
}

export interface WellDimensions {
  /** Arc length of one screen along the wall */
  screenWidth: number
  screenHeight: number
  /** Height of the middle of each ring, lowest first */
  ringCenters: number[]
}

export function wellDimensions(spanDegrees: number, shape: WellShape): WellDimensions {
  const { radius, ringCount, aspect, ringGap, floorClearance } = shape
  if (!(spanDegrees > 0)) throw new Error('Screen span must be positive')
  if (!(radius > 0)) throw new Error('Well radius must be positive')
  if (!(aspect > 0)) throw new Error('Screen aspect ratio must be positive')
  if (!Number.isInteger(ringCount) || ringCount < 1) throw new Error('The well needs a whole number of rings')
  // Written as a negated comparison so a NaN gap fails instead of slipping through
  if (!(ringGap > 0)) throw new Error('Rings need a clear gap between them')
  if (!(floorClearance >= 0)) throw new Error('The lowest ring cannot sit below the floor')

  const screenWidth = radius * ((spanDegrees * Math.PI) / 180)
  const screenHeight = screenWidth / aspect
  const ringCenters = Array.from(
    { length: ringCount },
    (_, ring) => floorClearance + ring * (screenHeight + ringGap) + screenHeight / 2,
  )

  return { screenWidth, screenHeight, ringCenters }
}

// Turns the layout's angles into world sizes: how big each screen is and how high each ring sits.
// Pure numbers, no three.js, so the maths is unit-tested.

export interface WellShape {
  /** Radius of the cylinder the screens curve around */
  radius: number
  ringCount: number
  /** Screen width divided by height; 1.6 is 16:10 */
  aspect: number
  /** Vertical space between neighbouring rings */
  ringGap: number
  /** Space between the floor and the lowest ring */
  floorClearance: number
  /** Wall height above the top ring */
  topPadding: number
  /** Width of the dark frame around each screen */
  frameThickness: number
}

export interface WellDimensions {
  /** Arc length of one screen along the wall */
  screenWidth: number
  screenHeight: number
  /** Height of the middle of each ring, lowest first */
  ringCenters: number[]
  wallHeight: number
}

export function wellDimensions(spanDegrees: number, shape: WellShape): WellDimensions {
  const { radius, ringCount, aspect, ringGap, floorClearance, topPadding, frameThickness } = shape
  if (!(spanDegrees > 0)) throw new Error('Screen span must be positive')
  if (!(radius > 0)) throw new Error('Well radius must be positive')
  if (!(aspect > 0)) throw new Error('Screen aspect ratio must be positive')
  if (!Number.isInteger(ringCount) || ringCount < 1) throw new Error('The well needs a whole number of rings')
  // Frames stick out on both sides of a screen, so neighbouring rings need room for two of them.
  // Written as a negated >= so a NaN gap fails the check instead of slipping through.
  if (!(ringGap >= frameThickness * 2)) throw new Error('The gap between rings is too small for the frames')

  const screenWidth = radius * ((spanDegrees * Math.PI) / 180)
  const screenHeight = screenWidth / aspect
  const ringCenters = Array.from(
    { length: ringCount },
    (_, ring) => floorClearance + ring * (screenHeight + ringGap) + screenHeight / 2,
  )
  const topOfLastRing = floorClearance + ringCount * screenHeight + (ringCount - 1) * ringGap

  return { screenWidth, screenHeight, ringCenters, wallHeight: topOfLastRing + topPadding }
}

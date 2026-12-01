// How far each ring of screens leans toward the viewer. Pure maths, no three.js.

/**
 * Angle, in radians, by which a panel's top edge should lean in toward the well's axis so its face
 * points at a viewer standing on the axis at `eyeY`. A panel straight above the viewer would need to
 * lean the full line-of-sight angle; `strength` (0 to 1) uses only that share of it, for a gentle tilt.
 * Negative for a panel below the viewer, which would lean the other way.
 */
export function ringTilt(centerY: number, eyeY: number, radius: number, strength: number): number {
  if (!(radius > 0)) throw new Error('The well radius must be positive')
  if (!(strength >= 0 && strength <= 1)) throw new Error('Tilt strength must be between 0 and 1')
  return Math.atan2(centerY - eyeY, radius) * strength
}

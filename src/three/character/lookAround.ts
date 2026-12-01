// The slow turn laid over the character's idle clip: he swings a little left and right, and his head
// leads the body, so he seems to take in the scene. A pure function of time with no three.js, so it
// is unit-tested; Character.tsx applies the two angles each frame.

export interface LookAroundShape {
  /** Time for one full cycle: left, back through the middle, right, and back */
  periodSeconds: number
  /** Furthest the body turns from straight ahead, in degrees */
  bodyYawDegrees: number
  /** Furthest the head turns beyond the body, in degrees */
  headYawDegrees: number
  /** How far ahead of the body, in time, the head moves */
  headLeadSeconds: number
  /** Time over which the turn eases in from standing still */
  rampSeconds: number
}

export interface LookAround {
  /** Turn of the whole body about the vertical axis, in radians (positive is counter-clockwise from above) */
  bodyYaw: number
  /** Extra turn of the head and neck beyond the body's, in radians */
  headYaw: number
}

const DEGREES_TO_RADIANS = Math.PI / 180

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

/** Eases in and out with zero speed (and zero acceleration) at both ends. */
const smootherstep = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10)

/**
 * A wave from -1 to 1 that lingers at each end. A plain sine already slows at its peaks; passing it
 * through smootherstep makes it hold there a little longer, like someone pausing to look.
 */
function easedWave(timeSeconds: number, periodSeconds: number): number {
  const sine = Math.sin((2 * Math.PI * timeSeconds) / periodSeconds)
  return 2 * smootherstep((1 + sine) / 2) - 1
}

/** The body and head angles at a time since the scene started. */
export function lookAround(elapsedSeconds: number, shape: LookAroundShape): LookAround {
  const { periodSeconds, bodyYawDegrees, headYawDegrees, headLeadSeconds, rampSeconds } = shape
  if (!(periodSeconds > 0)) throw new Error('The look-around period must be positive')
  if (!(rampSeconds >= 0)) throw new Error('The look-around ease-in time cannot be negative')
  if (!Number.isFinite(headLeadSeconds)) throw new Error('The head lead must be a number')

  const ramp = rampSeconds > 0 ? smootherstep(clamp01(elapsedSeconds / rampSeconds)) : 1
  return {
    bodyYaw: ramp * bodyYawDegrees * DEGREES_TO_RADIANS * easedWave(elapsedSeconds, periodSeconds),
    headYaw: ramp * headYawDegrees * DEGREES_TO_RADIANS * easedWave(elapsedSeconds + headLeadSeconds, periodSeconds),
  }
}

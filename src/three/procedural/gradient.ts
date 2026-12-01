// A colour gradient made of stops, sampled by position. Pure maths on plain numbers, so it is
// unit-tested; the sky dome uses it to colour each vertex by height.

export type Rgb = readonly [number, number, number]

export interface GradientStop {
  /** Position along the gradient, any range as long as the stops are in ascending order */
  at: number
  rgb: Rgb
}

/**
 * The colour at position `t`. Before the first stop and after the last, the end colours hold.
 * Two stops at the same position make a hard edge.
 */
export function sampleGradient(stops: readonly GradientStop[], t: number): Rgb {
  if (stops.length === 0) throw new Error('A gradient needs at least one stop')
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].at < stops[i - 1].at) throw new Error('Gradient stops must be in ascending order')
  }

  if (t <= stops[0].at) return stops[0].rgb
  const last = stops[stops.length - 1]
  if (t >= last.at) return last.rgb

  // The first stop past `t` is the upper end of the segment containing it
  const upperIndex = stops.findIndex((stop) => stop.at > t)
  const lower = stops[upperIndex - 1]
  const upper = stops[upperIndex]
  const amount = (t - lower.at) / (upper.at - lower.at)
  return [
    lower.rgb[0] + (upper.rgb[0] - lower.rgb[0]) * amount,
    lower.rgb[1] + (upper.rgb[1] - lower.rgb[1]) * amount,
    lower.rgb[2] + (upper.rgb[2] - lower.rgb[2]) * amount,
  ]
}

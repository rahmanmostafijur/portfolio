import { CanvasTexture } from 'three'

const TEXTURE_SIZE = 256

/** Opacity at each distance from the centre: [0 at the middle to 1 at the edge, 0 to 1 opaque] */
export type GlowProfile = readonly (readonly [position: number, alpha: number])[]

/** Bright in the middle, fading smoothly to nothing at the edge */
const DEFAULT_PROFILE: GlowProfile = [
  [0, 1],
  [0.35, 0.35],
  [1, 0],
]

/**
 * A white disc that fades to transparent at its edge, drawn on a canvas. Materials tint it, so one
 * texture serves the glow behind the character, the huge halo, and the floor mist. `profile` sets how
 * the opacity falls from the centre; the default is a bright core. The caller owns the texture and
 * must dispose it.
 */
export function createGlowTexture(profile: GlowProfile = DEFAULT_PROFILE): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_SIZE
  canvas.height = TEXTURE_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not create a 2D canvas for the glow texture')

  const half = TEXTURE_SIZE / 2
  const gradient = context.createRadialGradient(half, half, 0, half, half, half)
  for (const [position, alpha] of profile) gradient.addColorStop(position, `rgba(255,255,255,${alpha})`)
  context.fillStyle = gradient
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE)
  return new CanvasTexture(canvas)
}

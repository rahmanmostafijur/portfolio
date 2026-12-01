import { CanvasTexture } from 'three'

const TEXTURE_SIZE = 256

/**
 * A white disc that fades smoothly to transparent at its edge, drawn on a canvas. Materials tint it,
 * so one texture serves the glow behind the character, the huge halo, and the floor mist.
 * The caller owns the texture and must dispose it.
 */
export function createGlowTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_SIZE
  canvas.height = TEXTURE_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not create a 2D canvas for the glow texture')

  const half = TEXTURE_SIZE / 2
  const gradient = context.createRadialGradient(half, half, 0, half, half, half)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.35)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE)
  return new CanvasTexture(canvas)
}

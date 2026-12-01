import { useEffect, useMemo } from 'react'
import { AdditiveBlending, CanvasTexture } from 'three'
import { GLOW, PALETTE } from '@/three/sceneConfig'

const TEXTURE_SIZE = 256

/** A white disc that fades smoothly to transparent at its edge; the material tints it. */
function createGlowTexture(): CanvasTexture {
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

/**
 * Soft warm halo behind the character. A sprite always faces the camera, so it keeps working
 * when the camera moves. It adds light instead of covering, so the screens behind still show.
 */
export default function BackGlow() {
  const texture = useMemo(() => createGlowTexture(), [])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <sprite position={[...GLOW.position]} scale={[GLOW.size, GLOW.size, 1]}>
      <spriteMaterial
        map={texture}
        color={PALETTE.glow}
        opacity={GLOW.opacity}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
        fog={false}
      />
    </sprite>
  )
}

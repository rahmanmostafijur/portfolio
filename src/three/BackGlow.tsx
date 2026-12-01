import { useEffect, useMemo } from 'react'
import { AdditiveBlending, type Texture } from 'three'
import { GLOW, HALO, PALETTE } from '@/three/sceneConfig'
import { createGlowTexture } from '@/three/textures/glowTexture'

interface GlowSpriteProps {
  texture: Texture
  position: readonly [number, number, number]
  size: number
  opacity: number
  color: string
}

/** A soft halo that always faces the camera and adds light instead of covering what is behind it. */
function GlowSprite({ texture, position, size, opacity, color }: GlowSpriteProps) {
  return (
    <sprite position={[...position]} scale={[size, size, 1]}>
      <spriteMaterial
        map={texture}
        color={color}
        opacity={opacity}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
        fog={false}
      />
    </sprite>
  )
}

/**
 * Two glows behind the character. A tight one right behind him outlines him in light. A huge one
 * far behind the screens is hidden by the panels but shines through every gap between them, so the
 * gaps read as light rather than as holes.
 */
export default function BackGlow() {
  const texture = useMemo(() => createGlowTexture(), [])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <>
      <GlowSprite texture={texture} position={HALO.position} size={HALO.size} opacity={HALO.opacity} color={PALETTE.halo} />
      <GlowSprite texture={texture} position={GLOW.position} size={GLOW.size} opacity={GLOW.opacity} color={PALETTE.glow} />
    </>
  )
}

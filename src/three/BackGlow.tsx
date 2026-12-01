import { useEffect, useMemo, useRef, type Ref, type RefObject } from 'react'
import { AdditiveBlending, type SpriteMaterial, type Texture } from 'three'
import { useFrame } from '@react-three/fiber'
import { glowStrength } from '@/three/descent/descent'
import { useSmoothedProgress } from '@/three/descent/useSmoothedProgress'
import { DESCENT, GLOW, HALO, PALETTE } from '@/three/sceneConfig'
import { createGlowTexture } from '@/three/textures/glowTexture'

interface GlowSpriteProps {
  texture: Texture
  position: readonly [number, number, number]
  size: number
  color: string
  /** Lets the render loop set the opacity each frame, so it can follow the descent */
  materialRef: Ref<SpriteMaterial>
}

/** A soft halo that always faces the camera and adds light instead of covering what is behind it. */
function GlowSprite({ texture, position, size, color, materialRef }: GlowSpriteProps) {
  return (
    <sprite position={[...position]} scale={[size, size, 1]}>
      {/* Starts invisible; BackGlow sets the real opacity every frame */}
      <spriteMaterial
        ref={materialRef}
        map={texture}
        color={color}
        opacity={0}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
        fog={false}
      />
    </sprite>
  )
}

interface BackGlowProps {
  /** Scroll progress from 0 to 1; the glows fade in as the camera comes down level with the character */
  progress: RefObject<number>
}

/**
 * Two glows behind the character. A tight one right behind him outlines him in light. A huge one
 * far behind the screens is hidden by the panels but shines through every gap between them, so the
 * gaps read as light rather than as holes.
 *
 * Both are off while the camera looks down from above: a camera-facing sprite is a flat plane, and
 * from a high angle that plane slices through the floor, leaving a hard straight edge where the floor
 * starts hiding it. Level with the character that plane is nearly vertical and the edge is gone.
 */
export default function BackGlow({ progress }: BackGlowProps) {
  const texture = useMemo(() => createGlowTexture(), [])
  const smoothed = useSmoothedProgress(progress)
  const glowMaterial = useRef<SpriteMaterial>(null)
  const haloMaterial = useRef<SpriteMaterial>(null)

  useEffect(() => () => texture.dispose(), [texture])

  useFrame(() => {
    const strength = glowStrength(smoothed.current, DESCENT.glowFade.start, DESCENT.glowFade.end)
    if (glowMaterial.current) glowMaterial.current.opacity = GLOW.opacity * strength
    if (haloMaterial.current) haloMaterial.current.opacity = HALO.opacity * strength
  })

  return (
    <>
      <GlowSprite texture={texture} position={HALO.position} size={HALO.size} color={PALETTE.halo} materialRef={haloMaterial} />
      <GlowSprite texture={texture} position={GLOW.position} size={GLOW.size} color={PALETTE.glow} materialRef={glowMaterial} />
    </>
  )
}

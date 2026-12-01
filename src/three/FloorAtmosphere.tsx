import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { AdditiveBlending, type DirectionalLight, type MeshBasicMaterial } from 'three'
import { useFrame } from '@react-three/fiber'
import { atmosphereStrength } from '@/three/descent/descent'
import { useSmoothedProgress } from '@/three/descent/useSmoothedProgress'
import { ATMOSPHERE, DESCENT, PALETTE } from '@/three/sceneConfig'
import { createGlowTexture } from '@/three/textures/glowTexture'

interface FloorAtmosphereProps {
  /** Scroll progress from 0 to 1; the atmosphere fades out as the camera comes down level */
  progress: RefObject<number>
}

/**
 * The warm orange atmosphere seen from above. Looking down, the floor between and beyond the rings
 * is otherwise almost black, since only a pool of light falls on the rock. This is a broad radial
 * glow lying flat on the floor under the whole well: it lights the floor, the gaps between the rings
 * and the area around them, brightest in the middle and fading out toward the edge.
 *
 * It adds light instead of covering what is behind it, and it sits under the opaque screens, so
 * the panels stay dark and read against it. A flat disc is invisible edge-on, so unlike the
 * camera-facing glows behind the character it needs no special care at a low angle; it is faded
 * out only so the floor does not stay brighter than the level views want (see atmosphereStrength).
 *
 * A warm light shining straight down goes with it. The glow only lights the floor: without the
 * light the rock, which sits above the glow, would look like a dark pit in the bright floor.
 */
export default function FloorAtmosphere({ progress }: FloorAtmosphereProps) {
  const texture = useMemo(() => createGlowTexture(ATMOSPHERE.profile), [])
  const smoothed = useSmoothedProgress(progress)
  const material = useRef<MeshBasicMaterial>(null)
  const topLight = useRef<DirectionalLight>(null)

  useEffect(() => () => texture.dispose(), [texture])

  useFrame(() => {
    const strength = atmosphereStrength(smoothed.current, DESCENT.glowFade.start, DESCENT.glowFade.end)
    if (material.current) material.current.opacity = ATMOSPHERE.opacity * strength
    if (topLight.current) topLight.current.intensity = ATMOSPHERE.topLight * strength
  })

  return (
    <>
      {/* Straight down, from far above: lights the rock and floor, and fades with the glow below */}
      <directionalLight ref={topLight} position={[0, 30, 0]} color={PALETTE.atmosphere} intensity={ATMOSPHERE.topLight} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ATMOSPHERE.height, 0]} renderOrder={1}>
        <planeGeometry args={[ATMOSPHERE.size, ATMOSPHERE.size]} />
        {/* Opacity is set every frame by the callback above; this is only where it starts */}
        <meshBasicMaterial
          ref={material}
          map={texture}
          color={PALETTE.atmosphere}
          opacity={ATMOSPHERE.opacity}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
          fog={false}
        />
      </mesh>
    </>
  )
}

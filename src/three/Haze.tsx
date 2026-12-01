import { useEffect, useMemo } from 'react'
import { AdditiveBlending, DoubleSide } from 'three'
import { HAZE, PALETTE } from '@/three/sceneConfig'
import { createGlowTexture } from '@/three/textures/glowTexture'

/**
 * Low layers of warm mist over the floor. Each is a flat disc, brightest in the middle and fading to
 * nothing at its edge, and adds light instead of covering: seen from just above the floor they stack
 * into air that is thickest near the ground. They are lit by nothing and ignore fog.
 */
export default function Haze() {
  const texture = useMemo(() => createGlowTexture(), [])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <>
      {HAZE.heights.map((height) => (
        <mesh key={height} rotation={[-Math.PI / 2, 0, 0]} position={[0, height, 0]}>
          <circleGeometry args={[HAZE.radius, 48]} />
          <meshBasicMaterial
            map={texture}
            color={PALETTE.haze}
            opacity={HAZE.opacity}
            blending={AdditiveBlending}
            side={DoubleSide}
            transparent
            depthWrite={false}
            fog={false}
          />
        </mesh>
      ))}
    </>
  )
}

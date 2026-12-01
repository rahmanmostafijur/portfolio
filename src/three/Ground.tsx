import { useEffect, useMemo } from 'react'
import { createGroundTextures, disposeGroundTextures } from '@/three/ground/groundTextures'
import { GROUND } from '@/three/sceneConfig'

/** Cracked, dusty floor. The cracks come from a procedural bump map, so no image file is needed. */
export default function Ground() {
  const textures = useMemo(() => createGroundTextures(), [])

  useEffect(() => () => disposeGroundTextures(textures), [textures])

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
      <circleGeometry args={[GROUND.radius, 64]} />
      <meshStandardMaterial
        map={textures.color}
        bumpMap={textures.height}
        bumpScale={GROUND.bumpScale}
        roughness={1}
      />
    </mesh>
  )
}

import { FLOOR_Y, GROUND, PALETTE, TEXTURES } from '@/three/sceneConfig'
import { useLoadedTextures } from '@/three/textures/useLoadedTextures'

/** The disc's UVs span its whole diameter, so repeat once per `tileSize` world units */
const REPEAT = (GROUND.radius * 2) / GROUND.tileSize

const GROUND_TEXTURES = {
  albedo: { url: TEXTURES.ground.albedoUrl, isColor: true, repeat: REPEAT },
  normal: { url: TEXTURES.ground.normalUrl, isColor: false, repeat: REPEAT },
} as const

/**
 * Dried-mud floor. The cracks come from two baked images (a neutral albedo and a normal map made
 * from the same pattern). The albedo is tinted by the palette, and all the brightness comes from
 * the lights, so only a warm pool around the rock is lit and the rest falls to near-black.
 */
export default function Ground() {
  const { textures, hasFailed } = useLoadedTextures(GROUND_TEXTURES)
  // While the images load there is nothing to show; if they fail, a plain floor keeps the scene intact
  if (!textures && !hasFailed) return null

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y, 0]}>
      <circleGeometry args={[GROUND.radius, 64]} />
      <meshStandardMaterial
        key={textures ? 'textured' : 'plain'}
        color={PALETTE.groundPlate}
        map={textures?.albedo ?? null}
        normalMap={textures?.normal ?? null}
        normalScale={[GROUND.normalScale, GROUND.normalScale]}
        roughness={0.92}
      />
    </mesh>
  )
}

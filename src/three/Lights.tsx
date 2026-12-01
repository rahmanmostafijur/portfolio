import { LIGHTS, PALETTE } from '@/three/sceneConfig'

/**
 * Three lights: a dim warm fill so nothing is pitch black, a strong orange light behind the
 * character that shines toward the camera, and a soft front light so his face is not lost in shadow.
 */
export default function Lights() {
  return (
    <>
      <hemisphereLight args={[PALETTE.fillSky, PALETTE.fillGround, LIGHTS.fill]} />
      <directionalLight color={PALETTE.backLight} intensity={LIGHTS.back} position={[0, 8, -14]} />
      <directionalLight color={PALETTE.frontFill} intensity={LIGHTS.front} position={[3, 6, 12]} />
    </>
  )
}

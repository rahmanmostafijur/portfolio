import { useMemo } from 'react'
import { Object3D } from 'three'
import { LIGHTS, PALETTE, ROCK_TOP_Y } from '@/three/sceneConfig'

type Vec3 = [number, number, number]

/** A spot light whose target is part of the scene, so it keeps pointing where it is told. */
function AimedSpot(props: {
  position: Vec3
  aimAt: Vec3
  color: string
  intensity: number
  angle: number
  penumbra: number
}) {
  const { position, aimAt, color, intensity, angle, penumbra } = props
  const target = useMemo(() => new Object3D(), [])
  return (
    <>
      <primitive object={target} position={aimAt} />
      <spotLight
        position={position}
        target={target}
        color={color}
        intensity={intensity}
        angle={angle}
        penumbra={penumbra}
        decay={2}
      />
    </>
  )
}

/** Roughly where the character's chest is: the point the back and front lights aim at */
const CHEST: Vec3 = [0, ROCK_TOP_Y + 1.4, 0]

/**
 * Almost everything is dark on purpose. A warm pool of light falls on the rock and the floor around
 * it and fades to black with distance; an orange light behind the character outlines him against
 * the glow; a weak light from the front keeps his face readable. All three are spot lights, so
 * their strength falls off with distance instead of lighting the whole well evenly.
 */
export default function Lights() {
  return (
    <>
      <hemisphereLight args={[PALETTE.fillSky, PALETTE.fillGround, LIGHTS.fill]} />
      <AimedSpot
        position={[0, 8, 5]}
        aimAt={[0, 0, 0]}
        color={PALETTE.poolLight}
        intensity={LIGHTS.pool}
        angle={0.75}
        penumbra={1}
      />
      <AimedSpot
        position={[0, 6, -7]}
        aimAt={CHEST}
        color={PALETTE.backLight}
        intensity={LIGHTS.back}
        angle={0.5}
        penumbra={0.9}
      />
      <AimedSpot
        position={[2, 5, 11]}
        aimAt={CHEST}
        color={PALETTE.frontFill}
        intensity={LIGHTS.front}
        angle={0.35}
        penumbra={1}
      />
    </>
  )
}

import { useMemo } from 'react'
import { Object3D } from 'three'
import { LIGHTS, PALETTE, ROCK_TOP_Y, SHADOWS } from '@/three/sceneConfig'

type Vec3 = [number, number, number]

interface AimedSpotProps {
  position: Vec3
  aimAt: Vec3
  color: string
  intensity: number
  angle: number
  penumbra: number
  /** Whether the light casts soft shadows (see SHADOWS) */
  castsShadow?: boolean
}

/** A spot light whose target is part of the scene, so it keeps pointing where it is told. */
function AimedSpot({ position, aimAt, color, intensity, angle, penumbra, castsShadow = false }: AimedSpotProps) {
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
        castShadow={castsShadow}
        shadow-mapSize={[SHADOWS.mapSize, SHADOWS.mapSize]}
        shadow-radius={SHADOWS.radius}
        shadow-bias={SHADOWS.bias}
        shadow-normalBias={SHADOWS.normalBias}
        shadow-camera-near={2}
        shadow-camera-far={30}
      />
    </>
  )
}

/** Roughly where the character's chest, and his head and shoulders, are: what the lights aim at */
const CHEST: Vec3 = [0, ROCK_TOP_Y + 1.4, 0]
const SHOULDERS: Vec3 = [0, ROCK_TOP_Y + 1.9, 0]
const SUMMIT: Vec3 = [0, ROCK_TOP_Y + 0.3, 0]

/**
 * Almost everything is dark on purpose. A warm pool of light falls on the peak and the floor around
 * it and fades to black with distance. A second light from almost overhead is the one that casts
 * shadows, so the character's soft shadow falls on the rock below him. Two strong orange lights from
 * behind and to either side, and one from above and behind, draw a bright edge along his hair,
 * shoulders and arms, as if the glow behind him were wrapping round him. A weak light from the front
 * keeps his face readable. All are spot lights, so their strength falls off with distance.
 */
export default function Lights() {
  return (
    <>
      <hemisphereLight args={[PALETTE.fillSky, PALETTE.fillGround, LIGHTS.fill]} />
      <AimedSpot
        position={[-5, ROCK_TOP_Y + 7, 4.5]}
        aimAt={SUMMIT}
        color={PALETTE.poolLight}
        intensity={LIGHTS.pool}
        angle={0.55}
        penumbra={1}
      />
      {/* Steeply from above and to his left (about 70 degrees up): steeper than the rock's flanks, so the right-hand flank is lit and his shadow lands on it as a strip the camera sees in profile. A flank that faces away from a light, or the summit seen edge-on, would show no shadow at all. */}
      <AimedSpot
        position={[-3.2, ROCK_TOP_Y + 8, 0.8]}
        aimAt={SUMMIT}
        color={PALETTE.poolLight}
        intensity={LIGHTS.shadowKey}
        angle={0.3}
        penumbra={1}
        castsShadow
      />
      <AimedSpot
        position={[-5.5, ROCK_TOP_Y + 2.6, -6.5]}
        aimAt={SHOULDERS}
        color={PALETTE.rimLight}
        intensity={LIGHTS.rim}
        angle={0.4}
        penumbra={0.9}
      />
      <AimedSpot
        position={[5.5, ROCK_TOP_Y + 2.6, -6.5]}
        aimAt={SHOULDERS}
        color={PALETTE.rimLight}
        intensity={LIGHTS.rim}
        angle={0.4}
        penumbra={0.9}
      />
      <AimedSpot
        position={[0, ROCK_TOP_Y + 6.5, -4.5]}
        aimAt={SHOULDERS}
        color={PALETTE.hairLight}
        intensity={LIGHTS.hair}
        angle={0.35}
        penumbra={1}
      />
      <AimedSpot
        position={[2, ROCK_TOP_Y + 0.8, 10]}
        aimAt={CHEST}
        color={PALETTE.frontFill}
        intensity={LIGHTS.front}
        angle={0.35}
        penumbra={1}
      />
    </>
  )
}

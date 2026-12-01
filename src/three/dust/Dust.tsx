import { useMemo, useRef } from 'react'
import { DynamicDrawUsage, type BufferAttribute } from 'three'
import { useFrame } from '@react-three/fiber'
import { advanceDust, createDust } from '@/three/dust/dustMotion'
import { DUST, PALETTE } from '@/three/sceneConfig'

/** Longest time step one frame may advance, so returning to a hidden tab cannot make the motes jump */
const MAX_FRAME_SECONDS = 0.1

/** Warm motes drifting upward through the light. */
export default function Dust() {
  const field = useMemo(() => createDust(DUST), [])
  const positionAttribute = useRef<BufferAttribute>(null)

  useFrame(({ clock }, deltaSeconds) => {
    const attribute = positionAttribute.current
    if (!attribute) return
    advanceDust(
      attribute.array as Float32Array,
      field,
      Math.min(deltaSeconds, MAX_FRAME_SECONDS),
      clock.elapsedTime,
      DUST.height,
    )
    attribute.needsUpdate = true
  })

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute
          ref={positionAttribute}
          attach="attributes-position"
          args={[field.positions, 3]}
          usage={DynamicDrawUsage}
        />
      </bufferGeometry>
      <pointsMaterial color={PALETTE.dust} size={DUST.size} sizeAttenuation transparent opacity={0.6} depthWrite={false} />
    </points>
  )
}

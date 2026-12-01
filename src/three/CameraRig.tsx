import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CAMERA } from '@/three/sceneConfig'

/** Longest time step one frame may advance, so returning to a hidden tab cannot cause a jump */
const MAX_FRAME_SECONDS = 0.1
/** Matches the camera's starting position on the +z axis */
const START_ANGLE = Math.PI / 2

/** Slowly circles the camera around the peak. Phase 4 replaces this with click-to-card moves. */
export default function CameraRig() {
  const angle = useRef(START_ANGLE)

  useFrame(({ camera }, deltaSeconds) => {
    angle.current += Math.min(deltaSeconds, MAX_FRAME_SECONDS) * CAMERA.orbitSpeed
    camera.position.set(
      Math.cos(angle.current) * CAMERA.orbitRadius,
      CAMERA.height,
      Math.sin(angle.current) * CAMERA.orbitRadius,
    )
    camera.lookAt(0, CAMERA.targetY, 0)
  })

  return null
}

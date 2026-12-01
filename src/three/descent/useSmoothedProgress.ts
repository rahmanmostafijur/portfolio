import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { damp } from '@/three/descent/descent'
import { DESCENT } from '@/three/sceneConfig'

/** Longest time step one frame may advance, so returning to a hidden tab cannot make anything lurch */
const MAX_FRAME_SECONDS = 0.1

/**
 * A copy of the scroll progress that catches up gradually, so a mouse-wheel click or a keypress
 * glides instead of jumping. Everything that follows the descent (the camera, the glows) reads this
 * one value, so they all move together. It is updated once per frame, before anything that uses it
 * later in the same component, and starts exactly where the scroll is (no sweep from the top).
 */
export function useSmoothedProgress(progress: RefObject<number>): RefObject<number> {
  const smoothed = useRef(0)
  const hasStarted = useRef(false)

  useFrame((_, deltaSeconds) => {
    smoothed.current = hasStarted.current
      ? damp(smoothed.current, progress.current, DESCENT.smoothing, Math.min(deltaSeconds, MAX_FRAME_SECONDS))
      : progress.current
    hasStarted.current = true
  })

  return smoothed
}

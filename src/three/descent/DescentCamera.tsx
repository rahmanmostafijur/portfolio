import type { RefObject } from 'react'
import type { Fog } from 'three'
import { useFrame } from '@react-three/fiber'
import { cameraPose, fogAt, titleFade } from '@/three/descent/descent'
import { useSmoothedProgress } from '@/three/descent/useSmoothedProgress'
import { CAMERA, DESCENT, FOG } from '@/three/sceneConfig'

const SHAPE = {
  startHeight: DESCENT.startHeight,
  finalPosition: CAMERA.finalPosition,
  target: CAMERA.finalTarget,
} as const

interface DescentCameraProps {
  /** Scroll progress from 0 to 1, written by the scroll container and read here every frame */
  progress: RefObject<number>
  /** The HTML title, faded in step with the camera so the two never drift apart */
  title: RefObject<HTMLElement | null>
}

/**
 * Drives the camera down into the scene as the visitor scrolls. It follows a smoothed copy of the
 * scroll position, so a mouse-wheel click or a keypress glides instead of jumping. It also widens the
 * fog while looking down from the top and fades the HTML title, all from one number per frame, and
 * without ever re-rendering React.
 */
export default function DescentCamera({ progress, title }: DescentCameraProps) {
  // Registered before the callback below, so it is up to date by the time that one runs
  const smoothed = useSmoothedProgress(progress)

  useFrame(({ camera, scene }) => {
    const value = smoothed.current

    const pose = cameraPose(value, SHAPE)
    camera.position.set(...pose.position)
    camera.rotation.set(pose.pitchRadians, 0, 0)

    if (scene.fog) {
      const range = fogAt(value, DESCENT.topFog, FOG)
      const fog = scene.fog as Fog
      fog.near = range.near
      fog.far = range.far
    }

    const element = title.current
    if (element) {
      const fade = titleFade(value, DESCENT.titleFadeEnd)
      element.style.setProperty('opacity', String(fade.opacity))
      element.style.setProperty('transform', `scale(${fade.scale})`)
    }
  })

  return null
}

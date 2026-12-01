import type { RefObject } from 'react'
import { ACESFilmicToneMapping } from 'three'
import { Canvas } from '@react-three/fiber'
import { usePageVisible } from '@/hooks/usePageVisible'
import BackGlow from '@/three/BackGlow'
import Character from '@/three/Character'
import DescentCamera from '@/three/descent/DescentCamera'
import Dust from '@/three/dust/Dust'
import FloorAtmosphere from '@/three/FloorAtmosphere'
import Ground from '@/three/Ground'
import Haze from '@/three/Haze'
import Lights from '@/three/Lights'
import PostEffects from '@/three/PostEffects'
import Rock from '@/three/Rock'
import { CAMERA, DESCENT, EXPOSURE, MAX_PIXEL_RATIO, PALETTE, ROCK_TOP_Y } from '@/three/sceneConfig'
import SkyDome from '@/three/SkyDome'
import Well from '@/three/well/Well'

interface Scene3DProps {
  /** Scroll progress from 0 to 1; the camera follows it */
  progress: RefObject<number>
  /** The HTML title, faded by the camera as it descends */
  title: RefObject<HTMLElement | null>
}

/**
 * Renderer, camera, lights and the objects in the scene. The camera itself is driven by
 * DescentCamera, frame by frame, from the scroll position.
 */
export default function Scene3D({ progress, title }: Scene3DProps) {
  const isPageVisible = usePageVisible()

  return (
    <Canvas
      // PCFShadowMap, which three r187 blurs by the light's shadow radius: soft edges. (PCFSoftShadowMap,
      // the older name for this, has been removed from three.)
      shadows="percentage"
      dpr={[1, MAX_PIXEL_RATIO]}
      // 'never' stops the render loop entirely while the tab is hidden
      frameloop={isPageVisible ? 'always' : 'never'}
      // Only the starting point: DescentCamera takes over the position and angle on the first frame
      camera={{ fov: CAMERA.fov, near: CAMERA.near, far: CAMERA.far, position: [CAMERA.finalPosition[0], DESCENT.startHeight, 0] }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = EXPOSURE
      }}
      // Antialiasing is MSAA inside PostEffects' render target, so the canvas itself needs none
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping }}
    >
      <color attach="background" args={[PALETTE.sky]} />
      {/* The fog distances are animated by DescentCamera; these are where it starts */}
      <fog attach="fog" args={[PALETTE.fog, DESCENT.topFog.near, DESCENT.topFog.far]} />
      <DescentCamera progress={progress} title={title} />
      <SkyDome />
      <Lights />
      <Ground />
      <FloorAtmosphere progress={progress} />
      <Haze />
      <Well />
      <Rock />
      <Character position={[0, ROCK_TOP_Y, 0]} />
      <BackGlow progress={progress} />
      <Dust />
      <PostEffects />
    </Canvas>
  )
}

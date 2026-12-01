import { Canvas } from '@react-three/fiber'
import { usePageVisible } from '@/hooks/usePageVisible'
import BackGlow from '@/three/BackGlow'
import Character from '@/three/Character'
import Dust from '@/three/dust/Dust'
import Ground from '@/three/Ground'
import Haze from '@/three/Haze'
import Lights from '@/three/Lights'
import Rock from '@/three/Rock'
import { CAMERA, EXPOSURE, FOG, MAX_PIXEL_RATIO, PALETTE, ROCK_TOP_Y } from '@/three/sceneConfig'
import SkyDome from '@/three/SkyDome'
import Well from '@/three/well/Well'

/**
 * Renderer, camera, lights and the objects in the scene. This is the lazy-loaded chunk:
 * three.js and React Three Fiber are only downloaded when this module is imported.
 */
export default function Scene3D() {
  const isPageVisible = usePageVisible()

  return (
    <Canvas
      dpr={[1, MAX_PIXEL_RATIO]}
      // 'never' stops the render loop entirely while the tab is hidden
      frameloop={isPageVisible ? 'always' : 'never'}
      camera={{
        fov: CAMERA.fov,
        near: CAMERA.near,
        far: CAMERA.far,
        position: [...CAMERA.finalPosition],
      }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(...CAMERA.finalTarget)
        gl.toneMappingExposure = EXPOSURE
      }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={[PALETTE.sky]} />
      <fog attach="fog" args={[PALETTE.fog, FOG.near, FOG.far]} />
      <SkyDome />
      <Lights />
      <Ground />
      <Haze />
      <Well />
      <Rock />
      <Character position={[0, ROCK_TOP_Y, 0]} />
      <BackGlow />
      <Dust />
    </Canvas>
  )
}

import { Canvas } from '@react-three/fiber'
import { usePageVisible } from '@/hooks/usePageVisible'
import BackGlow from '@/three/BackGlow'
import Dust from '@/three/dust/Dust'
import Ground from '@/three/Ground'
import Lights from '@/three/Lights'
import PlaceholderCharacter from '@/three/PlaceholderCharacter'
import Rock from '@/three/Rock'
import { CAMERA, FOG, MAX_PIXEL_RATIO, PALETTE, ROCK_OPTIONS } from '@/three/sceneConfig'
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
      onCreated={({ camera }) => camera.lookAt(...CAMERA.finalTarget)}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={[PALETTE.sky]} />
      <fog attach="fog" args={[PALETTE.fog, FOG.near, FOG.far]} />
      <Lights />
      <Ground />
      <Well />
      <Rock />
      <PlaceholderCharacter position={[0, ROCK_OPTIONS.height, 0]} />
      <BackGlow />
      <Dust />
    </Canvas>
  )
}

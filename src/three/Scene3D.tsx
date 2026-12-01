import { Canvas } from '@react-three/fiber'
import { usePageVisible } from '@/hooks/usePageVisible'
import CameraRig from '@/three/CameraRig'
import Mountain from '@/three/Mountain'
import PlaceholderCharacter from '@/three/PlaceholderCharacter'
import { CAMERA, FOG, MAX_PIXEL_RATIO, MOUNTAIN_OPTIONS, PALETTE } from '@/three/sceneConfig'

function Lights() {
  return (
    <>
      <hemisphereLight args={[PALETTE.skyLight, PALETTE.groundLight, 0.9]} />
      <directionalLight color={PALETTE.sun} intensity={2.4} position={[30, 40, 20]} />
    </>
  )
}

/** A wide disc under the mountain; the fog fades its far edge into the sky. */
function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
      <circleGeometry args={[220, 48]} />
      <meshStandardMaterial color={PALETTE.ground} roughness={1} />
    </mesh>
  )
}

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
        position: [0, CAMERA.height, CAMERA.orbitRadius],
      }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={[PALETTE.sky]} />
      <fog attach="fog" args={[PALETTE.sky, FOG.near, FOG.far]} />
      <Lights />
      <Ground />
      <Mountain />
      <PlaceholderCharacter position={[0, MOUNTAIN_OPTIONS.height, 0]} />
      <CameraRig />
    </Canvas>
  )
}

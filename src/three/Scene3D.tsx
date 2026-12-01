import { Canvas } from '@react-three/fiber'
import { usePageVisible } from '@/hooks/usePageVisible'
import PlaceholderCharacter from '@/three/PlaceholderCharacter'
import Rock from '@/three/Rock'
import { CAMERA, FOG, MAX_PIXEL_RATIO, PALETTE, ROCK_OPTIONS } from '@/three/sceneConfig'

function Lights() {
  return (
    <>
      <hemisphereLight args={[PALETTE.fillSky, PALETTE.fillGround, 0.6]} />
      {/* The strong orange light sits behind the character and shines toward the camera */}
      <directionalLight color={PALETTE.backLight} intensity={5} position={[0, 8, -14]} />
      <directionalLight color={PALETTE.frontFill} intensity={0.7} position={[3, 6, 12]} />
    </>
  )
}

/** Temporary flat floor; replaced by the cracked ground in the next commit. */
function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
      <circleGeometry args={[60, 48]} />
      <meshStandardMaterial color={PALETTE.groundDust} roughness={1} />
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
        position: [...CAMERA.finalPosition],
      }}
      onCreated={({ camera }) => camera.lookAt(...CAMERA.finalTarget)}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={[PALETTE.sky]} />
      <fog attach="fog" args={[PALETTE.fog, FOG.near, FOG.far]} />
      <Lights />
      <Ground />
      <Rock />
      <PlaceholderCharacter position={[0, ROCK_OPTIONS.height, 0]} />
    </Canvas>
  )
}

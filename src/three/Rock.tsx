import { useMemo } from 'react'
import { Color } from 'three'
import { generateRock } from '@/three/rock/generateRock'
import { PALETTE, ROCK_OPTIONS } from '@/three/sceneConfig'

const BASE_COLOR = new Color(PALETTE.rockBase)
const TOP_COLOR = new Color(PALETTE.rockTop)

/** Darker at the foot, lighter where the light catches the top: one colour per vertex. */
function buildVertexColors(heightRatio: Float32Array): Float32Array {
  const colors = new Float32Array(heightRatio.length * 3)
  const scratch = new Color()
  heightRatio.forEach((ratio, i) => {
    scratch.lerpColors(BASE_COLOR, TOP_COLOR, ratio).toArray(colors, i * 3)
  })
  return colors
}

/**
 * The boulder under the character. The geometry is declared as JSX so React Three Fiber owns it
 * and frees the GPU buffers automatically when this component unmounts.
 */
export default function Rock() {
  const mesh = useMemo(() => generateRock(ROCK_OPTIONS), [])
  const colors = useMemo(() => buildVertexColors(mesh.heightRatio), [mesh])

  return (
    <mesh>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[mesh.positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        <bufferAttribute attach="index" args={[mesh.indices, 1]} />
      </bufferGeometry>
      <meshStandardMaterial vertexColors flatShading roughness={1} />
    </mesh>
  )
}

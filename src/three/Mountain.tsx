import { useMemo } from 'react'
import { Color } from 'three'
import { generateMountain } from '@/three/mountain/generateMountain'
import { MOUNTAIN_OPTIONS, PALETTE } from '@/three/sceneConfig'

// Height bands, as a share of the summit height: grass, then rock, then a snow cap
const COLOR_STOPS = [
  { at: 0, color: new Color(PALETTE.grass) },
  { at: 0.3, color: new Color(PALETTE.grass) },
  { at: 0.5, color: new Color(PALETTE.rock) },
  { at: 0.78, color: new Color(PALETTE.rock) },
  { at: 0.92, color: new Color(PALETTE.snow) },
  { at: 1, color: new Color(PALETTE.snow) },
]

/** Blends the two neighbouring stops for a height ratio, writing the result into `target`. */
function colorForRatio(ratio: number, target: Color): Color {
  for (let i = 1; i < COLOR_STOPS.length; i++) {
    const upper = COLOR_STOPS[i]
    if (ratio <= upper.at) {
      const lower = COLOR_STOPS[i - 1]
      const span = upper.at - lower.at
      return target.lerpColors(lower.color, upper.color, span === 0 ? 1 : (ratio - lower.at) / span)
    }
  }
  return target.copy(COLOR_STOPS[COLOR_STOPS.length - 1].color)
}

function buildVertexColors(heightRatio: Float32Array): Float32Array {
  const colors = new Float32Array(heightRatio.length * 3)
  const scratch = new Color()
  heightRatio.forEach((ratio, i) => {
    colorForRatio(ratio, scratch).toArray(colors, i * 3)
  })
  return colors
}

/**
 * The low-poly peak. The geometry is declared as JSX so React Three Fiber owns it and
 * frees the GPU buffers automatically when this component unmounts.
 */
export default function Mountain() {
  const mesh = useMemo(() => generateMountain(MOUNTAIN_OPTIONS), [])
  const colors = useMemo(() => buildVertexColors(mesh.heightRatio), [mesh])

  return (
    <mesh>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[mesh.positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        <bufferAttribute attach="index" args={[mesh.indices, 1]} />
      </bufferGeometry>
      <meshStandardMaterial vertexColors flatShading roughness={0.95} />
    </mesh>
  )
}

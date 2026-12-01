import { useMemo } from 'react'
import { Color } from 'three'
import { clamp01, fractalNoise, smoothstep } from '@/three/procedural/noise'
import { generateRock, type RockMesh } from '@/three/rock/generateRock'
import { FLOOR_Y, PALETTE, ROCK_BUMP_SCALE, ROCK_OPTIONS, ROCK_SINK, TEXTURES } from '@/three/sceneConfig'
import { useLoadedTextures } from '@/three/textures/useLoadedTextures'

const BASE_COLOR = new Color(PALETTE.rockBase)
const TOP_COLOR = new Color(PALETTE.rockTop)
/** Where the rock meets the floor it takes on the floor's colour, so the join does not show as a seam */
const FOOT_COLOR = new Color(PALETTE.groundPlate).multiplyScalar(0.4)
/** World units above the floor line over which the rock blends into the floor colour */
const FOOT_BLEND_HEIGHT = 0.35

const ROCK_TEXTURES = { detail: { url: TEXTURES.rock.url, isColor: false, repeat: 1 } } as const

/**
 * One colour per vertex: dark at the foot and lighter toward the top, broken up by patchy noise and
 * faint horizontal strata, and fading into the floor colour at the bottom.
 */
function buildVertexColors(mesh: RockMesh, seed: number): Float32Array {
  const colors = new Float32Array(mesh.heightRatio.length * 3)
  const scratch = new Color()
  mesh.heightRatio.forEach((ratio, i) => {
    const [x, y, z] = [mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]]
    const patches = fractalNoise(x, z + y * 1.3, seed + 7, 1.4, 3)
    const strata = 0.5 + 0.5 * Math.sin(y * 14 + patches * 5)
    const light = clamp01(ratio * 0.9 + (patches - 0.5) * 0.5 + (strata - 0.5) * 0.18)
    scratch.lerpColors(BASE_COLOR, TOP_COLOR, light)
    // The mesh is sunk into the floor, so measure the blend from the visible floor line, not the mesh's base
    const aboveFloor = y - ROCK_SINK - FLOOR_Y
    scratch.lerp(FOOT_COLOR, (1 - smoothstep(0, FOOT_BLEND_HEIGHT, aboveFloor)) * 0.85)
    scratch.toArray(colors, i * 3)
  })
  return colors
}

/**
 * The rock under the character, smooth-shaded, with its surface relief from a baked texture.
 * It is sunk slightly into the floor and shares the floor's colour at the base, so it grows out of
 * the ground. The geometry is declared as JSX so React Three Fiber frees its GPU buffers on unmount.
 */
export default function Rock() {
  const mesh = useMemo(() => generateRock(ROCK_OPTIONS), [])
  const colors = useMemo(() => buildVertexColors(mesh, ROCK_OPTIONS.seed), [mesh])
  const { textures } = useLoadedTextures(ROCK_TEXTURES)

  return (
    <mesh position={[0, -ROCK_SINK, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[mesh.positions, 3]} />
        <bufferAttribute attach="attributes-normal" args={[mesh.normals, 3]} />
        <bufferAttribute attach="attributes-uv" args={[mesh.uvs, 2]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        <bufferAttribute attach="index" args={[mesh.indices, 1]} />
      </bufferGeometry>
      <meshStandardMaterial
        key={textures ? 'textured' : 'plain'}
        vertexColors
        roughness={0.95}
        bumpMap={textures?.detail ?? null}
        bumpScale={ROCK_BUMP_SCALE}
      />
    </mesh>
  )
}

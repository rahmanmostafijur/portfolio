import { useEffect, useMemo } from 'react'
import { BackSide, BufferAttribute, Color, MeshBasicMaterial, SphereGeometry } from 'three'
import { sampleGradient, type GradientStop } from '@/three/procedural/gradient'
import { SKY } from '@/three/sceneConfig'

/** A sphere coloured by height from the config's gradient: the bright amber backdrop behind everything. */
function buildSky(): { geometry: SphereGeometry; material: MeshBasicMaterial } {
  // Colour objects hold values in the renderer's working space, which is what vertex colours expect
  const stops: GradientStop[] = SKY.stops.map(({ at, color }) => {
    const parsed = new Color(color)
    return { at, rgb: [parsed.r, parsed.g, parsed.b] }
  })

  const geometry = new SphereGeometry(SKY.radius, 48, 32)
  const heights = geometry.getAttribute('position')
  const colors = new Float32Array(heights.count * 3)
  for (let i = 0; i < heights.count; i++) {
    // 0 straight down, 0.5 at the horizon, 1 straight up
    const t = (heights.getY(i) / SKY.radius + 1) / 2
    colors.set(sampleGradient(stops, t), i * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))

  // Seen from inside, and unaffected by fog: it is the thing the fog fades toward. Fog colours are not
  // tone mapped, so the dome is not either, or its horizon would not match the fogged floor; dithering
  // hides the banding a smooth 8-bit gradient would otherwise show.
  const material = new MeshBasicMaterial({
    vertexColors: true,
    side: BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
    dithering: true,
  })
  return { geometry, material }
}

/** The warm backdrop: what shows through the gaps between the floating screens. */
export default function SkyDome() {
  const sky = useMemo(() => buildSky(), [])

  useEffect(
    () => () => {
      sky.geometry.dispose()
      sky.material.dispose()
    },
    [sky],
  )

  return <mesh geometry={sky.geometry} material={sky.material} renderOrder={-1} frustumCulled={false} />
}

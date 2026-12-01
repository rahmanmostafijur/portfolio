import { useEffect, useMemo } from 'react'
import { BackSide, CylinderGeometry } from 'three'
import { projects } from '@/data/profile'
import { CAMERA, PALETTE, SCREEN, WELL } from '@/three/sceneConfig'
import { layoutWell } from '@/three/well/layoutWell'
import type { PlaceholderSpec } from '@/three/well/placeholderTexture'
import { ringTilt } from '@/three/well/ringTilt'
import { usePlaceholderTextures } from '@/three/well/usePlaceholderTextures'
import { wellDimensions } from '@/three/well/wellDimensions'

const DEGREES_TO_RADIANS = Math.PI / 180
const PANEL_SEGMENTS = 24

/** A curved panel: a slice of a cylinder, open at both ends, centred on angle 0. */
function curvedPanel(radius: number, height: number, spanRadians: number): CylinderGeometry {
  return new CylinderGeometry(radius, radius, height, PANEL_SEGMENTS, 1, true, -spanRadians / 2, spanRadians)
}

const screenKey = (projectIndex: number, viewIndex: number): string => `${projectIndex}-${viewIndex}`

/** Everything the screens are made of that does not depend on the browser, built once. */
function buildWell() {
  const { shape, maxSpanDegrees, fill, startAngleDegrees, placeholderViewsPerProject, tiltStrength } = WELL
  const layout = layoutWell({
    viewsPerProject: projects.map(() => placeholderViewsPerProject),
    ringCount: shape.ringCount,
    maxSpanDegrees,
    fill,
    startAngleDegrees,
  })
  if (layout.conflicts.length > 0) {
    // Not fatal: the screens still render, but the brief says a project must not sit next to itself
    console.warn(`The screen layout has ${layout.conflicts.length} neighbouring screens of the same project.`)
  }
  const dimensions = wellDimensions(layout.spanDegrees, shape)
  const eyeHeight = CAMERA.finalPosition[1]
  const placeholders: PlaceholderSpec[] = layout.screens.map((screen) => ({
    key: screenKey(screen.projectIndex, screen.viewIndex),
    title: projects[screen.projectIndex].title,
    viewNumber: screen.viewIndex + 1,
    viewCount: placeholderViewsPerProject,
  }))

  return {
    layout,
    dimensions,
    placeholders,
    // Higher rings lean further in, so every panel faces the viewer standing at the centre
    tilts: dimensions.ringCenters.map((centerY) => ringTilt(centerY, eyeHeight, shape.radius, tiltStrength)),
    // Seen from inside the ring, so the panel is drawn on its back side
    panel: curvedPanel(shape.radius, dimensions.screenHeight, layout.spanDegrees * DEGREES_TO_RADIANS),
  }
}

/**
 * The floating curved screens: dark panels with clear space around them, so the glow behind shows
 * through the gaps. Each shows a faint placeholder until real project images arrive. The geometry is
 * shared by all panels and created by hand, so it is released explicitly on unmount; React Three
 * Fiber frees each panel's material itself, and the textures are owned by the hook.
 */
export default function Well() {
  const well = useMemo(() => buildWell(), [])
  const textures = usePlaceholderTextures(well.placeholders)

  useEffect(
    () => () => {
      well.panel.dispose()
    },
    [well],
  )

  const radius = WELL.shape.radius

  return (
    <group>
      {well.layout.screens.map((screen) => {
        const key = screenKey(screen.projectIndex, screen.viewIndex)
        const texture = textures?.get(key) ?? null
        return (
          <group
            key={key}
            position={[0, well.dimensions.ringCenters[screen.ring], 0]}
            rotation={[0, screen.centerAngleDegrees * DEGREES_TO_RADIANS, 0]}
          >
            {/* Pivot at the panel's own middle, so the tilt leans it around itself and not around the axis */}
            <group position={[0, 0, radius]} rotation={[-well.tilts[screen.ring], 0, 0]}>
              <mesh geometry={well.panel} position={[0, 0, -radius]}>
                {/* The picture is the emissive, so it reads the same whatever the lights do. Gaining a
                    texture changes the shader, hence the key. */}
                <meshStandardMaterial
                  key={texture ? 'textured' : 'plain'}
                  color={PALETTE.screenFace}
                  emissive={texture ? '#ffffff' : PALETTE.screenFace}
                  emissiveMap={texture}
                  emissiveIntensity={SCREEN.emissiveIntensity}
                  roughness={0.85}
                  side={BackSide}
                  // Screens keep their own darkness; the amber haze would wash them toward the backdrop
                  fog={false}
                />
              </mesh>
            </group>
          </group>
        )
      })}
    </group>
  )
}

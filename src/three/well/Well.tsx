import { useEffect, useMemo } from 'react'
import { BackSide, CylinderGeometry, MeshStandardMaterial } from 'three'
import { projects } from '@/data/profile'
import { CAMERA, PALETTE, SCREEN, WELL } from '@/three/sceneConfig'
import { layoutWell } from '@/three/well/layoutWell'
import { ringTilt } from '@/three/well/ringTilt'
import { wellDimensions } from '@/three/well/wellDimensions'

const DEGREES_TO_RADIANS = Math.PI / 180
const PANEL_SEGMENTS = 24

/** A curved panel: a slice of a cylinder, open at both ends, centred on angle 0. */
function curvedPanel(radius: number, height: number, spanRadians: number): CylinderGeometry {
  return new CylinderGeometry(radius, radius, height, PANEL_SEGMENTS, 1, true, -spanRadians / 2, spanRadians)
}

/** Everything the screens are made of, built once. All of them share one geometry and one material. */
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

  return {
    layout,
    dimensions,
    // Higher rings lean further in, so every panel faces the viewer standing at the centre
    tilts: dimensions.ringCenters.map((centerY) => ringTilt(centerY, eyeHeight, shape.radius, tiltStrength)),
    // Seen from inside the ring, so the panel is drawn on its back side
    panel: curvedPanel(shape.radius, dimensions.screenHeight, layout.spanDegrees * DEGREES_TO_RADIANS),
    // A subtle emissive makes a blank placeholder read as a lit screen rather than a dark slab
    material: new MeshStandardMaterial({
      color: PALETTE.screen,
      emissive: PALETTE.screenGlow,
      emissiveIntensity: SCREEN.emissiveIntensity,
      roughness: 0.7,
      side: BackSide,
    }),
  }
}

/**
 * The floating curved screens. Each is a separate panel with clear space around it, so the glow
 * behind shows through the gaps. The panels are blank for now; the project images arrive later.
 * Geometry and material are created by hand and shared, so they are released explicitly on unmount.
 */
export default function Well() {
  const well = useMemo(() => buildWell(), [])

  useEffect(
    () => () => {
      well.panel.dispose()
      well.material.dispose()
    },
    [well],
  )

  const radius = WELL.shape.radius

  return (
    <group>
      {well.layout.screens.map((screen) => (
        <group
          key={`${screen.projectIndex}-${screen.viewIndex}`}
          position={[0, well.dimensions.ringCenters[screen.ring], 0]}
          rotation={[0, screen.centerAngleDegrees * DEGREES_TO_RADIANS, 0]}
        >
          {/* Pivot at the panel's own middle, so the tilt leans it around itself and not around the axis */}
          <group position={[0, 0, radius]} rotation={[-well.tilts[screen.ring], 0, 0]}>
            <mesh geometry={well.panel} material={well.material} position={[0, 0, -radius]} />
          </group>
        </group>
      ))}
    </group>
  )
}

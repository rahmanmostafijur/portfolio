import { useEffect, useMemo } from 'react'
import { BackSide, CylinderGeometry, MeshStandardMaterial } from 'three'
import { projects } from '@/data/profile'
import { PALETTE, WELL } from '@/three/sceneConfig'
import { layoutWell } from '@/three/well/layoutWell'
import { wellDimensions } from '@/three/well/wellDimensions'

const DEGREES_TO_RADIANS = Math.PI / 180
const WALL_SEGMENTS = 64
const PANEL_SEGMENTS = 24
/** How far behind a screen its frame sits, and how far behind the frames the wall sits */
const FRAME_DEPTH = 0.03
const WALL_DEPTH = 0.06

/** A curved panel: a slice of a cylinder, open at both ends, centred on angle 0. */
function curvedPanel(radius: number, height: number, spanRadians: number): CylinderGeometry {
  return new CylinderGeometry(radius, radius, height, PANEL_SEGMENTS, 1, true, -spanRadians / 2, spanRadians)
}

/** Everything the well is made of, built once. All screens share one geometry and one material. */
function buildWell() {
  const { shape, maxSpanDegrees, fill, startAngleDegrees, placeholderViewsPerProject } = WELL
  const layout = layoutWell({
    viewsPerProject: projects.map(() => placeholderViewsPerProject),
    ringCount: shape.ringCount,
    maxSpanDegrees,
    fill,
    startAngleDegrees,
  })
  if (layout.conflicts.length > 0) {
    // Not fatal: the well still renders, but the brief says a project must not sit next to itself
    console.warn(`The well layout has ${layout.conflicts.length} neighbouring screens of the same project.`)
  }
  const dimensions = wellDimensions(layout.spanDegrees, shape)
  const spanRadians = layout.spanDegrees * DEGREES_TO_RADIANS
  const frameAngle = shape.frameThickness / shape.radius

  return {
    layout,
    dimensions,
    // Seen from inside the cylinder, so every surface is drawn on its back side
    face: curvedPanel(shape.radius, dimensions.screenHeight, spanRadians),
    frame: curvedPanel(
      shape.radius + FRAME_DEPTH,
      dimensions.screenHeight + shape.frameThickness * 2,
      spanRadians + frameAngle * 2,
    ),
    wall: new CylinderGeometry(
      shape.radius + WALL_DEPTH,
      shape.radius + WALL_DEPTH,
      dimensions.wallHeight,
      WALL_SEGMENTS,
      1,
      true,
    ),
    faceMaterial: new MeshStandardMaterial({
      color: PALETTE.screen,
      emissive: PALETTE.screen,
      emissiveIntensity: 0.6,
      roughness: 0.7,
      side: BackSide,
    }),
    frameMaterial: new MeshStandardMaterial({ color: PALETTE.frame, roughness: 0.8, metalness: 0.3, side: BackSide }),
    wallMaterial: new MeshStandardMaterial({ color: PALETTE.wall, roughness: 1, side: BackSide }),
  }
}

/**
 * The open cylinder lined with rings of curved screens. The screens are blank for now; the project
 * images arrive in a later step. Geometry and materials are created by hand and shared, so they are
 * released explicitly when the component unmounts.
 */
export default function Well() {
  const well = useMemo(() => buildWell(), [])

  useEffect(
    () => () => {
      well.face.dispose()
      well.frame.dispose()
      well.wall.dispose()
      well.faceMaterial.dispose()
      well.frameMaterial.dispose()
      well.wallMaterial.dispose()
    },
    [well],
  )

  return (
    <group>
      <mesh geometry={well.wall} material={well.wallMaterial} position={[0, well.dimensions.wallHeight / 2, 0]} />
      {well.layout.screens.map((screen) => (
        <group
          key={`${screen.projectIndex}-${screen.viewIndex}`}
          position={[0, well.dimensions.ringCenters[screen.ring], 0]}
          rotation={[0, screen.centerAngleDegrees * DEGREES_TO_RADIANS, 0]}
        >
          <mesh geometry={well.frame} material={well.frameMaterial} />
          <mesh geometry={well.face} material={well.faceMaterial} />
        </group>
      ))}
    </group>
  )
}

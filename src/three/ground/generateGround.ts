// Draws dried-mud ground as plain pixel arrays (no canvas, no three.js), so it can be unit-tested
// in Node and run from the bake script (scripts/bake-textures.mjs).
//
// The cracks are Voronoi patterns: scatter one point per grid cell, and a pixel sits on a crack when
// its nearest and second-nearest points are almost the same distance away. To look like mud rather
// than tiles:
//  - hierarchy: big blocks (the main network) are subdivided by a finer network and then by hairline
//    cracks, each only in patches, the way drying mud really splits
//  - uneven plates: every cell gets a random weight that grows or shrinks its plate
//  - domain warping: the lookup position is pushed around by smooth noise first, so straight edges wander
//  - varied width: a slow noise widens and narrows each crack along its length
// Every noise is tileable and every point set wraps around, so the texture repeats without a seam.
//
// The albedo is neutral grey on purpose: the scene tints it with a palette colour at runtime, so the
// colour can change without re-baking, and brightness comes from the lights, not from the texture.
import { hash01, smoothstep, tileableFractalNoise } from '@/three/procedural/noise'

export interface GroundOptions {
  /** Cells of the main crack network across the texture; more cells mean smaller blocks */
  cells: number
  /** Width and height of the square texture in pixels */
  size: number
  seed: number
}

export interface GroundPixels {
  /** One byte per pixel, neutral grey: near 0 in a crack, brighter on the plates */
  albedo: Uint8ClampedArray
  /** One value per pixel in 0..1: 0 at the bottom of a crack, close to 1 on top of a plate */
  height: Float32Array
}

const MIN_SIZE = 8
const MIN_CELLS = 2
/** Cell-distance over which a crack fades from black to plate, for each crack scale (before width variation) */
const MAIN_CRACK_WIDTH = 0.03
const MEDIUM_CRACK_WIDTH = 0.045
const HAIRLINE_CRACK_WIDTH = 0.07
/** The finer networks have this many times more cells across than the main one */
const MEDIUM_DENSITY = 2
const HAIRLINE_DENSITY = 5
/** How much a cell's random weight can grow or shrink its plate, in cells */
const WEIGHT_RANGE = 0.2
const WARP_PERIOD = 3
/** How far, in main-network cells, the warp can push a lookup */
const WARP_AMPLITUDE = 0.9
const WIDTH_PERIOD = 6
const EDGE_SHADE_WIDTH = 0.12
const GRAIN_STRENGTH = 0.05
const PLATE_TINT_RANGE = 0.14
const CRACK_LUMINANCE = 0.04
const PLATE_LUMINANCE = 0.62
/**
 * A lookup can land this many cells outside the grid: the warp, scaled up for the densest network.
 * The wrap table covers that plus the 3x3 search around it, so raising the warp or the density can
 * never read past the table's end.
 */
const WRAP_MARGIN = Math.ceil(WARP_AMPLITUDE * HAIRLINE_DENSITY) + 2

interface Voronoi {
  cells: number
  pointX: Float32Array
  pointY: Float32Array
  /** Pushes a plate's boundary toward its neighbours (positive weight) or away (negative), in cells */
  weight: Float32Array
  /** Maps a cell index from -WRAP_MARGIN up to cells + WRAP_MARGIN back into 0..cells-1 */
  wrap: Int32Array
}

interface Nearest {
  /** Difference between the second-nearest and nearest weighted distances, in cells: 0 on a crack */
  edge: number
  /** Index of the cell owning the nearest point */
  cell: number
}

function createVoronoi(cells: number, seed: number): Voronoi {
  const pointX = new Float32Array(cells * cells)
  const pointY = new Float32Array(cells * cells)
  const weight = new Float32Array(cells * cells)
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const cell = cy * cells + cx
      pointX[cell] = hash01(cx, cy, seed)
      pointY[cell] = hash01(cx, cy, seed + 1)
      weight[cell] = (hash01(cx, cy, seed + 2) - 0.5) * 2 * WEIGHT_RANGE
    }
  }
  const wrap = Int32Array.from({ length: cells + WRAP_MARGIN * 2 }, (_, i) => (((i - WRAP_MARGIN) % cells) + cells) % cells)
  return { cells, pointX, pointY, weight, wrap }
}

/** Finds the nearest and second-nearest points around (gx, gy), searching the 3x3 cells nearby. */
function findNearest(voronoi: Voronoi, gx: number, gy: number, out: Nearest): void {
  const { cells, pointX, pointY, weight, wrap } = voronoi
  const cellX = Math.floor(gx)
  const cellY = Math.floor(gy)
  let nearest = Infinity
  let secondNearest = Infinity
  let nearestCell = 0
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const nx = cellX + ox
      const ny = cellY + oy
      const cell = wrap[ny + WRAP_MARGIN] * cells + wrap[nx + WRAP_MARGIN]
      const dx = gx - (nx + pointX[cell])
      const dy = gy - (ny + pointY[cell])
      // A positive weight makes a point seem closer, so its plate grows
      const distance = Math.sqrt(dx * dx + dy * dy) - weight[cell]
      if (distance < nearest) {
        secondNearest = nearest
        nearest = distance
        nearestCell = cell
      } else if (distance < secondNearest) {
        secondNearest = distance
      }
    }
  }
  out.edge = secondNearest - nearest
  out.cell = nearestCell
}

function assertValid({ size, cells }: GroundOptions): void {
  if (!Number.isInteger(size) || size < MIN_SIZE) throw new Error(`Ground size must be an integer of at least ${MIN_SIZE}`)
  if (!Number.isInteger(cells) || cells < MIN_CELLS) throw new Error(`Ground needs at least ${MIN_CELLS} cells`)
}

const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

export function generateGround(options: GroundOptions): GroundPixels {
  assertValid(options)
  const { size, cells, seed } = options

  const main = createVoronoi(cells, seed)
  const medium = createVoronoi(cells * MEDIUM_DENSITY, seed + 101)
  const hairline = createVoronoi(cells * HAIRLINE_DENSITY, seed + 202)
  const mainNearest: Nearest = { edge: 0, cell: 0 }
  const mediumNearest: Nearest = { edge: 0, cell: 0 }
  const hairlineNearest: Nearest = { edge: 0, cell: 0 }
  // The noises need whole-number periods; these are in units of "noise cells across the texture"
  const noise = (u: number, v: number, period: number, salt: number, octaves: number): number =>
    tileableFractalNoise(u * period, v * period, period, seed + salt, octaves)

  const albedo = new Uint8ClampedArray(size * size)
  const height = new Float32Array(size * size)

  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size

      // Domain warp: push the lookup point around so straight Voronoi edges wander
      const warpX = (noise(u, v, WARP_PERIOD, 11, 4) - 0.5) * 2 * WARP_AMPLITUDE
      const warpY = (noise(u, v, WARP_PERIOD, 12, 4) - 0.5) * 2 * WARP_AMPLITUDE
      const widthVariation = noise(u, v, WIDTH_PERIOD, 13, 3)

      // Big blocks, with cracks that widen and narrow along their length
      findNearest(main, u * cells + warpX, v * cells + warpY, mainNearest)
      const mainPlate = smoothstep(0, MAIN_CRACK_WIDTH * (0.3 + 1.7 * widthVariation), mainNearest.edge)

      // Finer cracks subdividing some blocks, in coherent patches
      findNearest(
        medium,
        u * medium.cells + warpX * MEDIUM_DENSITY,
        v * medium.cells + warpY * MEDIUM_DENSITY,
        mediumNearest,
      )
      const mediumPatch = smoothstep(0.46, 0.6, noise(u, v, 3, 14, 3))
      const mediumPlate =
        1 - mediumPatch * (1 - smoothstep(0, MEDIUM_CRACK_WIDTH * (0.4 + 1.2 * widthVariation), mediumNearest.edge))

      // Hairline cracks, rarer still
      findNearest(
        hairline,
        u * hairline.cells + warpX * HAIRLINE_DENSITY,
        v * hairline.cells + warpY * HAIRLINE_DENSITY,
        hairlineNearest,
      )
      const hairlinePatch = smoothstep(0.58, 0.7, noise(u, v, 5, 17, 3))
      const hairlinePlate = 1 - hairlinePatch * (1 - smoothstep(0, HAIRLINE_CRACK_WIDTH, hairlineNearest.edge))

      const plate = mainPlate * mediumPlate * hairlinePlate

      // Plates dip toward their edges and carry a little unevenness of their own
      const edgeShade = smoothstep(0, EDGE_SHADE_WIDTH, mainNearest.edge)
      const unevenness = noise(u, v, 40, 15, 2) - 0.5
      const pixel = py * size + px
      height[pixel] = clamp01(plate * (0.74 + 0.26 * edgeShade + 0.08 * unevenness))

      // Neutral brightness: each block slightly different, broad blotches of dust, darker near cracks
      const blockTint = 1 + (hash01(mainNearest.cell, 0, seed + 5) - 0.5) * 2 * PLATE_TINT_RANGE
      const pieceTint = 1 + (hash01(mediumNearest.cell, 1, seed + 6) - 0.5) * PLATE_TINT_RANGE * 0.6
      const blotches = 0.85 + 0.3 * noise(u, v, 4, 16, 3)
      const grain = 1 + (hash01(px, py, seed + 9) - 0.5) * GRAIN_STRENGTH
      const darkening = 0.8 + 0.2 * edgeShade
      const plateLuminance = Math.min(1, PLATE_LUMINANCE * blockTint * pieceTint * blotches * darkening * grain)
      albedo[pixel] = mix(CRACK_LUMINANCE, plateLuminance, plate) * 255
    }
  }

  return { albedo, height }
}

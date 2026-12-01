// Draws a cracked, dusty ground as plain pixel arrays (no canvas, no three.js), so it can be
// unit-tested in Node. groundTextures.ts turns the result into GPU textures.
//
// The cracks follow a Voronoi pattern: scatter one point per grid cell, and a pixel sits on a crack
// when its nearest and second-nearest points are almost the same distance away. Points wrap around
// the grid edges, so the texture tiles without a visible seam.
import { hash01, smoothstep } from '@/three/procedural/noise'

export type Rgb = readonly [number, number, number]

export interface GroundOptions {
  /** Width and height of the square texture in pixels */
  size: number
  /** Voronoi cells across the texture; more cells mean smaller plates */
  cells: number
  seed: number
  dustRgb: Rgb
  crackRgb: Rgb
}

export interface GroundPixels {
  /** RGBA, 4 bytes per pixel */
  color: Uint8ClampedArray
  /** One byte per pixel: 0 at the bottom of a crack, 255 on top of a plate */
  height: Uint8ClampedArray
}

const MIN_SIZE = 8
const MIN_CELLS = 2
/** Keeps each cell's point away from the cell edge, so neighbouring points never sit on top of each other */
const POINT_MARGIN = 0.15
/** Distance (in cells) over which a crack fades from black to plate */
const CRACK_WIDTH = 0.07
/** Distance (in cells) over which a plate darkens toward its cracks */
const EDGE_SHADE_WIDTH = 0.4
const GRAIN_STRENGTH = 0.08
const TWO_PI = Math.PI * 2

export function hexToRgb(hex: string): Rgb {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!match) throw new Error(`Expected a #rrggbb colour, got "${hex}"`)
  return [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)]
}

function assertValid({ size, cells }: GroundOptions): void {
  if (!Number.isInteger(size) || size < MIN_SIZE) throw new Error(`Ground size must be an integer of at least ${MIN_SIZE}`)
  if (!Number.isInteger(cells) || cells < MIN_CELLS) throw new Error(`Ground needs at least ${MIN_CELLS} cells`)
}

const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount

/** Wraps a cell index that is at most one step outside the grid; a comparison is far cheaper than `%`. */
const wrapCell = (index: number, cells: number): number => (index < 0 ? index + cells : index >= cells ? index - cells : index)

/**
 * Soft blotches of lighter and darker dust, made from sine waves with whole-number frequencies so
 * they tile. Each wave splits into a part that depends only on the column and a part that depends
 * only on the row, so those are worked out once per column and row instead of once per pixel.
 */
function dustWaves(size: number, seed: number) {
  const phases = [hash01(1, 2, seed + 7), hash01(3, 4, seed + 7), hash01(5, 6, seed + 7)]
  const columnBroad = new Float32Array(size)
  const columnFineSin = new Float32Array(size)
  const columnFineCos = new Float32Array(size)
  const rowBroad = new Float32Array(size)
  const rowFineSin = new Float32Array(size)
  const rowFineCos = new Float32Array(size)

  for (let i = 0; i < size; i++) {
    const t = i / size
    columnBroad[i] = Math.sin(TWO_PI * (2 * t + phases[0]))
    columnFineSin[i] = Math.sin(TWO_PI * (5 * t + phases[2]))
    columnFineCos[i] = Math.cos(TWO_PI * (5 * t + phases[2]))
    rowBroad[i] = Math.sin(TWO_PI * (3 * t + phases[1]))
    rowFineSin[i] = Math.sin(TWO_PI * 4 * t)
    rowFineCos[i] = Math.cos(TWO_PI * 4 * t)
  }

  // sin(a + b) = sin(a)cos(b) + cos(a)sin(b), with a from the column and b from the row
  return (column: number, row: number): number =>
    0.5 +
    0.2 * columnBroad[column] * rowBroad[row] +
    0.15 * (columnFineSin[column] * rowFineCos[row] + columnFineCos[column] * rowFineSin[row])
}

export function generateGround(options: GroundOptions): GroundPixels {
  assertValid(options)
  const { size, cells, seed, dustRgb, crackRgb } = options

  // One scattered point per cell, stored as its offset inside the cell
  const pointX = new Float32Array(cells * cells)
  const pointY = new Float32Array(cells * cells)
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      pointX[cy * cells + cx] = POINT_MARGIN + (1 - 2 * POINT_MARGIN) * hash01(cx, cy, seed)
      pointY[cy * cells + cx] = POINT_MARGIN + (1 - 2 * POINT_MARGIN) * hash01(cx, cy, seed + 1)
    }
  }
  const dustAt = dustWaves(size, seed)

  const color = new Uint8ClampedArray(size * size * 4)
  const height = new Uint8ClampedArray(size * size)

  for (let py = 0; py < size; py++) {
    const gy = (py / size) * cells
    const cellY = Math.floor(gy)
    for (let px = 0; px < size; px++) {
      const gx = (px / size) * cells
      const cellX = Math.floor(gx)

      // Squared distances to the nearest and second-nearest points, searching the 3x3 cells around.
      // Squares keep the same order as distances, so the square roots wait until the end.
      let nearest = Infinity
      let secondNearest = Infinity
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const nx = cellX + ox
          const ny = cellY + oy
          const wrapped = wrapCell(ny, cells) * cells + wrapCell(nx, cells)
          const dx = gx - (nx + pointX[wrapped])
          const dy = gy - (ny + pointY[wrapped])
          const squared = dx * dx + dy * dy
          if (squared < nearest) {
            secondNearest = nearest
            nearest = squared
          } else if (squared < secondNearest) {
            secondNearest = squared
          }
        }
      }

      const edge = Math.sqrt(secondNearest) - Math.sqrt(nearest)
      const crackLine = smoothstep(0, CRACK_WIDTH, edge)
      const edgeShade = smoothstep(0, EDGE_SHADE_WIDTH, edge)
      const grain = (hash01(px, py, seed + 9) - 0.5) * GRAIN_STRENGTH
      const plateLight = (0.72 + 0.28 * edgeShade) * (0.8 + 0.4 * (dustAt(px, py) + grain))

      const pixel = py * size + px
      color[pixel * 4] = mix(crackRgb[0], dustRgb[0] * plateLight, crackLine)
      color[pixel * 4 + 1] = mix(crackRgb[1], dustRgb[1] * plateLight, crackLine)
      color[pixel * 4 + 2] = mix(crackRgb[2], dustRgb[2] * plateLight, crackLine)
      color[pixel * 4 + 3] = 255
      height[pixel] = 255 * crackLine * (0.75 + 0.25 * edgeShade)
    }
  }

  return { color, height }
}

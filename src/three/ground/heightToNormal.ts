// Turns a height field into a tangent-space normal map, so lighting can pick out cracks and
// plate edges. Pure maths on plain arrays, so it is unit-tested and usable from the bake script.

/**
 * Builds RGB normal-map bytes (3 per pixel) from heights.
 *
 * Follows the image convention three.js expects for textures loaded from files: the first row is the
 * top of the image, so a height that rises toward the bottom raises the green channel. The map wraps
 * around its edges, so a tiled texture has no seam. `strength` scales how steep the heights read.
 */
export function heightToNormalMap(height: Float32Array, size: number, strength: number): Uint8ClampedArray {
  if (height.length !== size * size) throw new Error('The height data does not match the map size')
  if (!(strength >= 0)) throw new Error('Normal strength cannot be negative')

  const normals = new Uint8ClampedArray(size * size * 3)
  const at = (x: number, y: number): number => height[((y + size) % size) * size + ((x + size) % size)]

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Slopes along the image's x and y (rows grow downward), by central differences
      const slopeX = ((at(x + 1, y) - at(x - 1, y)) * strength) / 2
      const slopeRows = ((at(x, y + 1) - at(x, y - 1)) * strength) / 2
      // Surface normal (-dh/dx, +dh/drow, 1): the picture's y axis points down, texture v points up
      const length = Math.hypot(slopeX, slopeRows, 1)
      const index = (y * size + x) * 3
      normals[index] = ((-slopeX / length) * 0.5 + 0.5) * 255
      normals[index + 1] = ((slopeRows / length) * 0.5 + 0.5) * 255
      normals[index + 2] = ((1 / length) * 0.5 + 0.5) * 255
    }
  }
  return normals
}

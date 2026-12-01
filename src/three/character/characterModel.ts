// Small pure helpers for loading the character model: checking the file really is a GLB,
// choosing which animation to loop, and sizing the model. No three.js, so they are unit-tested.

const GLB_MAGIC = [0x67, 0x6c, 0x54, 0x46] // "glTF"
const GLB_VERSION = 2
const GLB_HEADER_BYTES = 12

/**
 * True when the bytes start like a binary glTF 2 file. A static host often answers a missing file
 * with its home page and a 200 status (Vercel's catch-all rewrite does), so the status code cannot
 * tell us whether /models/character.glb exists; the first bytes can.
 */
export function isGlb(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < GLB_HEADER_BYTES) return false
  const view = new DataView(buffer)
  return GLB_MAGIC.every((byte, i) => view.getUint8(i) === byte) && view.getUint32(4, true) === GLB_VERSION
}

/** The clip to loop: one named like "idle" if there is one, otherwise the first. */
export function pickClip<T extends { name: string }>(clips: readonly T[]): T | undefined {
  return clips.find((clip) => /idle/i.test(clip.name)) ?? clips[0]
}

export interface ModelFit {
  scale: number
  /** Height to add after scaling so the lowest point sits exactly on the ground */
  offsetY: number
}

/** Scale and lift that make a model of the given vertical extent stand `targetHeight` tall on y = 0. */
export function fitToHeight(minY: number, maxY: number, targetHeight: number): ModelFit {
  const height = maxY - minY
  if (!(height > 0)) throw new Error('The model has no height')
  if (!(targetHeight > 0)) throw new Error('The target height must be positive')
  const scale = targetHeight / height
  // "0 -" rather than a unary minus, so a model already on the ground gets +0 instead of -0
  return { scale, offsetY: 0 - minY * scale }
}

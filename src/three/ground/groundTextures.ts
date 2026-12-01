// The browser half of the ground: turns the pixel arrays from generateGround.ts into GPU textures.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { generateGround, hexToRgb } from '@/three/ground/generateGround'
import { GROUND, PALETTE } from '@/three/sceneConfig'

const MAX_ANISOTROPY = 8

export interface GroundTextures {
  color: CanvasTexture
  height: CanvasTexture
}

function canvasFromPixels(size: number, rgba: Uint8ClampedArray<ArrayBuffer>): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not create a 2D canvas for the ground texture')
  context.putImageData(new ImageData(rgba, size, size), 0, 0)
  return canvas
}

/** The height map is one byte per pixel; canvases need RGBA, so copy it into all three colour channels. */
function grayscaleToRgba(gray: Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
  const rgba = new Uint8ClampedArray(gray.length * 4)
  gray.forEach((value, i) => {
    rgba[i * 4] = value
    rgba[i * 4 + 1] = value
    rgba[i * 4 + 2] = value
    rgba[i * 4 + 3] = 255
  })
  return rgba
}

function tile(texture: CanvasTexture): CanvasTexture {
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  // The ground disc's UVs span its whole diameter, so repeat once per `tileSize` world units
  texture.repeat.set((GROUND.radius * 2) / GROUND.tileSize, (GROUND.radius * 2) / GROUND.tileSize)
  texture.anisotropy = MAX_ANISOTROPY
  return texture
}

/** Generates the cracked-ground textures. Takes a moment on the main thread, so call it once. */
export function createGroundTextures(): GroundTextures {
  const { size } = GROUND.texture
  const pixels = generateGround({
    ...GROUND.texture,
    dustRgb: hexToRgb(PALETTE.groundDust),
    crackRgb: hexToRgb(PALETTE.groundCrack),
  })

  const color = tile(new CanvasTexture(canvasFromPixels(size, pixels.color as Uint8ClampedArray<ArrayBuffer>)))
  color.colorSpace = SRGBColorSpace
  // The height map is data, not a picture, so it keeps the default (non-colour) space
  const height = tile(new CanvasTexture(canvasFromPixels(size, grayscaleToRgba(pixels.height))))
  return { color, height }
}

/** Textures are not freed with the material that uses them, so release them explicitly. */
export function disposeGroundTextures(textures: GroundTextures): void {
  textures.color.dispose()
  textures.height.dispose()
}

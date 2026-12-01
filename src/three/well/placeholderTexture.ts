// Draws the blank placeholder shown on each screen until real project images exist: a dark charcoal
// face, the project title in low-contrast text, a small "n / total" counter, and a thin brighter rim
// so the screen's edges catch the light. Browser-only (it uses a canvas); the text fitting it relies
// on is in placeholderLayout.ts, where it is tested.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { PALETTE, SCREEN } from '@/three/sceneConfig'
import { fitText } from '@/three/well/placeholderLayout'

export interface PlaceholderSpec {
  /** Identifies the screen this texture belongs to */
  key: string
  title: string
  /** Which view of the project this screen shows, counting from 1, and how many views it has */
  viewNumber: number
  viewCount: number
}

const FONT_FAMILY = "'Geist Variable', system-ui, sans-serif"
/** What to ask the browser to load before drawing, so the text is not set in a fallback face */
export const PLACEHOLDER_FONT = `600 32px ${FONT_FAMILY}`

const TITLE_MAX_LINES = 3
const TITLE_START_SIZE = 46
const TITLE_MIN_SIZE = 22
const LINE_HEIGHT = 1.25
const COUNTER_SIZE = 20
const MAX_ANISOTROPY = 8

export function drawPlaceholder(spec: PlaceholderSpec): CanvasTexture {
  const { width, height, rimWidth } = SCREEN.texture
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not create a 2D canvas for a placeholder screen')

  // Face: near-black charcoal, a touch lighter at the top
  const face = context.createLinearGradient(0, 0, 0, height)
  face.addColorStop(0, PALETTE.screenFace)
  face.addColorStop(1, PALETTE.screenFaceDeep)
  context.fillStyle = face
  context.fillRect(0, 0, width, height)

  // Title, wrapped and shrunk to fit, centred a little above the middle
  const maxWidth = width * 0.76
  const fitted = fitText(spec.title, maxWidth, TITLE_MAX_LINES, TITLE_START_SIZE, TITLE_MIN_SIZE, (text, size) => {
    context.font = `600 ${size}px ${FONT_FAMILY}`
    return context.measureText(text).width
  })
  context.font = `600 ${fitted.fontSize}px ${FONT_FAMILY}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = PALETTE.screenText
  const lineHeight = fitted.fontSize * LINE_HEIGHT
  const firstLineY = height * 0.46 - ((fitted.lines.length - 1) * lineHeight) / 2
  fitted.lines.forEach((line, i) => context.fillText(line, width / 2, firstLineY + i * lineHeight))

  context.font = `500 ${COUNTER_SIZE}px ${FONT_FAMILY}`
  context.fillStyle = PALETTE.screenCounter
  context.fillText(`${spec.viewNumber} / ${spec.viewCount}`, width / 2, height * 0.84)

  // Rim, inset by half its width so the whole line stays on the canvas
  context.strokeStyle = PALETTE.screenRim
  context.lineWidth = rimWidth
  context.strokeRect(rimWidth / 2, rimWidth / 2, width - rimWidth, height - rimWidth)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = MAX_ANISOTROPY
  // The curved panel is seen from inside, where its texture coordinates run right to left, so mirror
  // the picture horizontally to make it read the right way round
  texture.wrapS = RepeatWrapping
  texture.repeat.x = -1
  texture.offset.x = 1
  return texture
}

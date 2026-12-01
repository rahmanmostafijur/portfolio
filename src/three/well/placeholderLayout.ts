// Text layout for the placeholder screens: wrapping a project title and shrinking it to fit.
// Pure maths with the text measurement passed in, so it is unit-tested without a canvas.

const SIZE_STEP = 2
const ELLIPSIS = '…'

/** Splits text into lines no wider than `maxWidth`. A single word wider than that gets its own line. */
export function wrapText(text: string, maxWidth: number, measure: (text: string) => number): string[] {
  const lines: string[] = []
  let current = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || measure(candidate) <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

export interface FittedText {
  lines: string[]
  fontSize: number
}

/**
 * Finds the largest font size, from `startSize` down to `minSize`, at which the text wraps into at
 * most `maxLines` lines that all fit within `maxWidth`. If even the smallest size does not fit, the
 * text is cut to `maxLines` lines with an ellipsis, so a very long title can never overflow its screen.
 */
export function fitText(
  text: string,
  maxWidth: number,
  maxLines: number,
  startSize: number,
  minSize: number,
  measure: (text: string, fontSize: number) => number,
): FittedText {
  if (!(maxWidth > 0)) throw new Error('The text width must be positive')
  if (!Number.isInteger(maxLines) || maxLines < 1) throw new Error('At least one line must be allowed')
  if (!(minSize > 0) || startSize < minSize) throw new Error('The start size must be at least the minimum size')

  for (let fontSize = startSize; fontSize >= minSize; fontSize -= SIZE_STEP) {
    const lines = wrapText(text, maxWidth, (line) => measure(line, fontSize))
    const fits = lines.length <= maxLines && lines.every((line) => measure(line, fontSize) <= maxWidth)
    if (fits) return { lines, fontSize }
  }

  const lines = wrapText(text, maxWidth, (line) => measure(line, minSize))
  if (lines.length <= maxLines) return { lines, fontSize: minSize }
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = `${kept[maxLines - 1]}${ELLIPSIS}`
  return { lines: kept, fontSize: minSize }
}

import { describe, expect, test } from 'vitest'
import { fitText, wrapText } from '@/three/well/placeholderLayout'

/** Every character is half as wide as the font is tall, whatever the text */
const measure = (text: string, size: number): number => text.length * size * 0.5

describe('wrapText', () => {
  const fixedWidth = (text: string): number => text.length * 10

  test('keeps short text on one line', () => {
    expect(wrapText('Task Manager', 200, fixedWidth)).toEqual(['Task Manager'])
  })

  test('breaks between words when a line would be too wide', () => {
    expect(wrapText('Air Pollution Monitoring', 130, fixedWidth)).toEqual(['Air Pollution', 'Monitoring'])
  })

  test('puts a word that is wider than the line on its own line instead of dropping it', () => {
    expect(wrapText('A Extraordinarilylongword B', 100, fixedWidth)).toEqual(['A', 'Extraordinarilylongword', 'B'])
  })

  test('collapses runs of whitespace and ignores the ends', () => {
    expect(wrapText('  Japan   Hands ', 400, fixedWidth)).toEqual(['Japan Hands'])
  })

  test('returns no lines for empty text', () => {
    expect(wrapText('   ', 100, fixedWidth)).toEqual([])
  })
})

describe('fitText', () => {
  test('uses the largest size when the text already fits', () => {
    expect(fitText('NexaAI', 400, 3, 40, 20, measure)).toEqual({ lines: ['NexaAI'], fontSize: 40 })
  })

  test('shrinks the font until the text fits within the allowed lines', () => {
    const fitted = fitText('Air Pollution Monitoring & Forecasting', 300, 2, 40, 14, measure)
    expect(fitted.lines.length).toBeLessThanOrEqual(2)
    expect(fitted.fontSize).toBeLessThan(40)
    expect(fitted.fontSize).toBeGreaterThanOrEqual(14)
    for (const line of fitted.lines) expect(measure(line, fitted.fontSize)).toBeLessThanOrEqual(300)
  })

  test('picks the largest size that fits, not just any that does', () => {
    const fitted = fitText('Air Pollution Monitoring & Forecasting', 300, 2, 40, 14, measure)
    const larger = fitText('Air Pollution Monitoring & Forecasting', 300, 2, fitted.fontSize + 2, fitted.fontSize + 2, measure)
    // One step bigger must overflow, so the minimum-size fallback trims it with an ellipsis
    expect(larger.lines.join(' ')).toContain('…')
  })

  test('cuts the text with an ellipsis when even the smallest size cannot fit it', () => {
    const fitted = fitText('One two three four five six seven eight nine ten eleven twelve', 120, 2, 20, 16, measure)
    expect(fitted.fontSize).toBe(16)
    expect(fitted.lines).toHaveLength(2)
    expect(fitted.lines[1].endsWith('…')).toBe(true)
  })

  test.each([
    ['no lines allowed', () => fitText('x', 100, 0, 20, 10, measure)],
    ['a minimum size above the start size', () => fitText('x', 100, 2, 10, 20, measure)],
    ['a non-positive width', () => fitText('x', 0, 2, 20, 10, measure)],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow()
  })
})

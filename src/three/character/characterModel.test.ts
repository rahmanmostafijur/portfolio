import { describe, expect, test } from 'vitest'
import { fitToHeight, isGlb, pickClip } from '@/three/character/characterModel'

/** A 12-byte GLB header: "glTF", version 2, total length */
function glbHeader(version = 2): ArrayBuffer {
  const buffer = new ArrayBuffer(12)
  const view = new DataView(buffer)
  new Uint8Array(buffer).set([0x67, 0x6c, 0x54, 0x46])
  view.setUint32(4, version, true)
  view.setUint32(8, 12, true)
  return buffer
}

describe('isGlb', () => {
  test('accepts a binary glTF 2 header', () => {
    expect(isGlb(glbHeader())).toBe(true)
  })

  test('rejects a host answering a missing file with its home page', () => {
    const html = new TextEncoder().encode('<!doctype html><html><body></body></html>')
    expect(isGlb(html.buffer as ArrayBuffer)).toBe(false)
  })

  test('rejects empty and truncated data', () => {
    expect(isGlb(new ArrayBuffer(0))).toBe(false)
    expect(isGlb(glbHeader().slice(0, 8))).toBe(false)
  })

  test('rejects another glTF version', () => {
    expect(isGlb(glbHeader(1))).toBe(false)
  })
})

describe('pickClip', () => {
  test('returns nothing when the model has no animation', () => {
    expect(pickClip([])).toBeUndefined()
  })

  test('prefers a clip named idle, whatever its case', () => {
    const clips = [{ name: 'Walk' }, { name: 'Idle_Loop' }, { name: 'Wave' }]
    expect(pickClip(clips)).toBe(clips[1])
  })

  test('falls back to the first clip', () => {
    const clips = [{ name: 'Wave' }, { name: 'Walk' }]
    expect(pickClip(clips)).toBe(clips[0])
  })
})

describe('fitToHeight', () => {
  test('scales the model to the target height and lifts its feet to zero', () => {
    const { scale, offsetY } = fitToHeight(-1, 3, 2)
    expect(scale).toBeCloseTo(0.5, 6)
    // After scaling, the lowest point sits at -1 * 0.5 = -0.5, so lift by 0.5
    expect(offsetY).toBeCloseTo(0.5, 6)
  })

  test('works for a model already standing on zero', () => {
    expect(fitToHeight(0, 1.8, 2.7)).toEqual({ scale: 1.5, offsetY: 0 })
  })

  test.each([
    ['a flat model', () => fitToHeight(2, 2, 2.7)],
    ['an upside-down box', () => fitToHeight(3, 1, 2.7)],
    ['a non-positive target', () => fitToHeight(0, 1, 0)],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow()
  })
})

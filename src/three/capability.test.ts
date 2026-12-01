import { describe, expect, test } from 'vitest'
import {
  decideImmersive,
  evaluateCapability,
  resolveImmersiveMode,
  type CapabilityEnv,
} from '@/three/capability'

const capableDesktop: CapabilityEnv = {
  hasWebGL: true,
  isSoftwareRenderer: false,
  prefersReducedMotion: false,
  isCoarsePointer: false,
  viewportWidth: 1440,
  hardwareConcurrency: 8,
  deviceMemoryGb: 8,
}

const withEnv = (overrides: Partial<CapabilityEnv>): CapabilityEnv => ({
  ...capableDesktop,
  ...overrides,
})

describe('resolveImmersiveMode', () => {
  test('is off when the 3d flag is missing', () => {
    expect(resolveImmersiveMode('')).toBe('off')
    expect(resolveImmersiveMode('?ref=newsletter')).toBe('off')
  })

  test('is auto for ?3d=1', () => {
    expect(resolveImmersiveMode('?3d=1')).toBe('auto')
    expect(resolveImmersiveMode('?utm=x&3d=1')).toBe('auto')
  })

  test('is force for ?3d=force', () => {
    expect(resolveImmersiveMode('?3d=force')).toBe('force')
  })

  test('ignores any other flag value', () => {
    expect(resolveImmersiveMode('?3d=0')).toBe('off')
    expect(resolveImmersiveMode('?3d=yes')).toBe('off')
  })
})

describe('evaluateCapability', () => {
  test('accepts a capable desktop', () => {
    expect(evaluateCapability(capableDesktop)).toEqual({ capable: true })
  })

  test.each([
    ['no-webgl', { hasWebGL: false }],
    ['software-renderer', { isSoftwareRenderer: true }],
    ['reduced-motion', { prefersReducedMotion: true }],
    ['touch-device', { isCoarsePointer: true }],
    ['small-screen', { viewportWidth: 800 }],
    ['low-cpu', { hardwareConcurrency: 2 }],
    ['low-memory', { deviceMemoryGb: 2 }],
  ] as const)('rejects with reason %s', (reason, overrides) => {
    expect(evaluateCapability(withEnv(overrides))).toEqual({ capable: false, reason })
  })

  test('does not penalise browsers that hide CPU or memory details', () => {
    const result = evaluateCapability(
      withEnv({ hardwareConcurrency: undefined, deviceMemoryGb: undefined }),
    )
    expect(result).toEqual({ capable: true })
  })

  test('accepts the exact minimum thresholds', () => {
    const result = evaluateCapability(
      withEnv({ viewportWidth: 1024, hardwareConcurrency: 4, deviceMemoryGb: 4 }),
    )
    expect(result).toEqual({ capable: true })
  })

  test('reports the first failing check when several fail', () => {
    const result = evaluateCapability(withEnv({ hasWebGL: false, prefersReducedMotion: true }))
    expect(result).toEqual({ capable: false, reason: 'no-webgl' })
  })
})

describe('decideImmersive', () => {
  test('never runs when the mode is off', () => {
    expect(decideImmersive('off', capableDesktop)).toBe(false)
  })

  test('auto runs only on capable devices', () => {
    expect(decideImmersive('auto', capableDesktop)).toBe(true)
    expect(decideImmersive('auto', withEnv({ isCoarsePointer: true }))).toBe(false)
  })

  test('force skips the device checks but still needs WebGL', () => {
    const lowEnd = withEnv({ isSoftwareRenderer: true, hardwareConcurrency: 1, viewportWidth: 500 })
    expect(decideImmersive('force', lowEnd)).toBe(true)
    expect(decideImmersive('force', withEnv({ hasWebGL: false }))).toBe(false)
  })

  test('force does not override reduced motion', () => {
    expect(decideImmersive('force', withEnv({ prefersReducedMotion: true }))).toBe(false)
  })
})

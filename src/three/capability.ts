// Decides whether this visitor should get the 3D experience.
// Everything here is a pure function of plain data, so it can be unit-tested without a browser.
// The impure part (probing WebGL, matchMedia, ...) lives in readEnvironment.ts.

export type ImmersiveMode = 'off' | 'auto' | 'force'

/** Facts about the visitor's device, collected once in the browser. */
export interface CapabilityEnv {
  hasWebGL: boolean
  /** True for CPU-rendered WebGL (SwiftShader, llvmpipe, ...), which is far too slow for a 3D scene */
  isSoftwareRenderer: boolean
  prefersReducedMotion: boolean
  isCoarsePointer: boolean
  viewportWidth: number
  /** Undefined when the browser does not expose it (Safari, Firefox) */
  hardwareConcurrency: number | undefined
  /** Undefined when the browser does not expose it (Safari, Firefox) */
  deviceMemoryGb: number | undefined
}

export type CapabilityFailure =
  | 'no-webgl'
  | 'software-renderer'
  | 'reduced-motion'
  | 'touch-device'
  | 'small-screen'
  | 'low-cpu'
  | 'low-memory'

export type CapabilityResult = { capable: true } | { capable: false; reason: CapabilityFailure }

export const MIN_VIEWPORT_WIDTH = 1024
export const MIN_CPU_CORES = 4
export const MIN_MEMORY_GB = 4

const FLAG_NAME = '3d'

/**
 * Reads the temporary `?3d=` flag that gates the experience while it is being built.
 * `1` runs the normal capability checks; `force` skips the device checks (for testing on weak hardware).
 */
export function resolveImmersiveMode(search: string): ImmersiveMode {
  const value = new URLSearchParams(search).get(FLAG_NAME)
  if (value === '1') return 'auto'
  if (value === 'force') return 'force'
  return 'off'
}

/** Runs every device check in order and reports the first one that fails. */
export function evaluateCapability(env: CapabilityEnv): CapabilityResult {
  if (!env.hasWebGL) return { capable: false, reason: 'no-webgl' }
  if (env.isSoftwareRenderer) return { capable: false, reason: 'software-renderer' }
  if (env.prefersReducedMotion) return { capable: false, reason: 'reduced-motion' }
  if (env.isCoarsePointer) return { capable: false, reason: 'touch-device' }
  if (env.viewportWidth < MIN_VIEWPORT_WIDTH) return { capable: false, reason: 'small-screen' }
  if (env.hardwareConcurrency !== undefined && env.hardwareConcurrency < MIN_CPU_CORES) {
    return { capable: false, reason: 'low-cpu' }
  }
  if (env.deviceMemoryGb !== undefined && env.deviceMemoryGb < MIN_MEMORY_GB) {
    return { capable: false, reason: 'low-memory' }
  }
  return { capable: true }
}

/**
 * Final yes/no for mounting the 3D layer.
 * `force` still respects WebGL support and reduced motion: those are about "can" and "should not".
 */
export function decideImmersive(mode: ImmersiveMode, env: CapabilityEnv): boolean {
  if (mode === 'off') return false
  if (mode === 'auto') return evaluateCapability(env).capable
  return env.hasWebGL && !env.prefersReducedMotion
}

// The browser-facing half of capability detection: it collects the facts that
// evaluateCapability (capability.ts) judges. Kept separate so the judging stays pure and testable.
import type { CapabilityEnv } from '@/three/capability'

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i

interface WebGLProbe {
  hasWebGL: boolean
  isSoftwareRenderer: boolean
}

/** Releases a probe context right away; the real scene creates its own. */
function release(gl: WebGL2RenderingContext): void {
  gl.getExtension('WEBGL_lose_context')?.loseContext()
}

/**
 * Creates throwaway WebGL2 contexts to see whether the GPU path exists and is real hardware.
 * WebGL2 only: three.js cannot create a renderer on WebGL1, so a WebGL1-only device counts as none.
 */
function probeWebGL(): WebGLProbe {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return { hasWebGL: false, isSoftwareRenderer: false }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : ''
    release(gl)

    // Browsers refuse this flag when the context would be CPU-rendered or badly slow. It is more
    // reliable than the renderer name, which some browsers mask, so the name is only a second opinion.
    const fastGl = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: true })
    if (fastGl) release(fastGl)

    return { hasWebGL: true, isSoftwareRenderer: fastGl === null || SOFTWARE_RENDERER.test(renderer) }
  } catch {
    return { hasWebGL: false, isSoftwareRenderer: false }
  }
}

export function readEnvironment(): CapabilityEnv {
  const { hasWebGL, isSoftwareRenderer } = probeWebGL()
  const navigatorWithMemory = navigator as Navigator & { deviceMemory?: number }

  return {
    hasWebGL,
    isSoftwareRenderer,
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    isCoarsePointer: window.matchMedia('(pointer: coarse)').matches,
    viewportWidth: window.innerWidth,
    hardwareConcurrency: navigator.hardwareConcurrency || undefined,
    deviceMemoryGb: navigatorWithMemory.deviceMemory,
  }
}

// The browser-facing half of capability detection: it collects the facts that
// evaluateCapability (capability.ts) judges. Kept separate so the judging stays pure and testable.
import type { CapabilityEnv } from '@/three/capability'

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i

interface WebGLProbe {
  hasWebGL: boolean
  isSoftwareRenderer: boolean
}

/** Creates a throwaway WebGL context to see whether the GPU path exists and is real hardware. */
function probeWebGL(): WebGLProbe {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (!gl) return { hasWebGL: false, isSoftwareRenderer: false }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : ''
    // Release the GPU context right away; the real scene creates its own
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { hasWebGL: true, isSoftwareRenderer: SOFTWARE_RENDERER.test(renderer) }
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

import { useEffect, useMemo } from 'react'
import { HalfFloatType, Vector2, WebGLRenderTarget } from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { useFrame, useThree } from '@react-three/fiber'
import { POST } from '@/three/sceneConfig'

/** Runs after everything that moves the camera or the character, which all use the default priority 0 */
const RENDER_PRIORITY = 1

/**
 * Renders the scene through a short chain of passes instead of straight to the screen:
 *
 *  1. The scene is drawn into a half-float target. Half float lets the bright glows keep values
 *     above 1 (they would be clipped on the way to an 8-bit screen). It can also be multisampled
 *     (POST.msaaSamples), but that roughly halved the frame rate on an integrated GPU at 1080p, so by
 *     default edges are smoothed by SMAA at the end instead.
 *  2. A bloom pass picks out only the pixels brighter than the threshold, blurs them across a chain of
 *     shrinking targets (so it is cheap) and adds them back: the soft bloom on the glows. The threshold
 *     is on linear luminance before tone mapping. It sits above everything on the character and below
 *     the background glow, so only the glow blooms (the character's albedo is scaled to guarantee that,
 *     see CHARACTER_MATERIAL).
 *  3. The output pass applies the renderer's ACES tone mapping and colour space, which a render
 *     target skips.
 *  4. SMAA smooths the edges of the finished image. It works on the tone-mapped result, so a very
 *     bright rim-lit edge cannot leave the sparkle that averaging samples before tone mapping can.
 *
 * Giving useFrame a positive priority makes this the one render of the frame: React Three Fiber stops
 * drawing the scene itself while any such callback exists.
 */
export default function PostEffects() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)

  const composer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: POST.msaaSamples })
    const effectComposer = new EffectComposer(gl, target)
    effectComposer.addPass(new RenderPass(scene, camera))
    const { strength, radius, threshold } = POST.bloom
    effectComposer.addPass(new UnrealBloomPass(new Vector2(1, 1), strength, radius, threshold))
    effectComposer.addPass(new OutputPass())
    // Last, on the finished 8-bit image: it finds edges by their colour contrast and smooths them
    if (POST.smaa) effectComposer.addPass(new SMAAPass())
    return effectComposer
  }, [gl, scene, camera])

  // Follows the canvas size and the device pixel ratio, which R3F changes within the `dpr` range
  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio())
    composer.setSize(size.width, size.height)
  }, [composer, gl, size])

  useEffect(() => () => composer.dispose(), [composer])

  useFrame((_, deltaSeconds) => {
    composer.render(deltaSeconds)
  }, RENDER_PRIORITY)

  return null
}

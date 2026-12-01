import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { decideImmersive, resolveImmersiveMode } from '@/three/capability'
import { readEnvironment } from '@/three/readEnvironment'
import SceneLoader from '@/three/SceneLoader'

// three.js and React Three Fiber live in this chunk and are never fetched unless the layer mounts
const Scene3D = lazy(() => import('@/three/Scene3D'))

const SCENE_LABEL = 'Interactive 3D scene: a low-poly mountain with a character standing on its peak'

let cachedDecision: boolean | null = null

/** Probes the device at most once per page load, using the flag the page was opened with. */
function getClientDecision(): boolean {
  if (cachedDecision === null) {
    const mode = resolveImmersiveMode(window.location.search)
    // Visitors without the flag never even probe WebGL
    cachedDecision = mode !== 'off' && decideImmersive(mode, readEnvironment())
  }
  return cachedDecision
}

/** The decision never changes while the page is open, so there is nothing to subscribe to. */
const subscribeToNothing = (): (() => void) => () => {}

/** The server cannot know the visitor's device, so it always renders without the 3D layer. */
const getServerDecision = (): boolean => false

/**
 * Full-screen 3D layer drawn over the regular 2D page.
 *
 * useSyncExternalStore is React's tool for "different value on the server and in the browser":
 * during hydration it uses the server value (no layer), so the first client render matches the
 * prerendered HTML exactly. Right after hydration finishes it switches to the real decision.
 * This does the job of a `mounted` flag set in an effect, without setState inside an effect.
 */
export default function ImmersiveLayer() {
  const isActive = useSyncExternalStore(subscribeToNothing, getClientDecision, getServerDecision)

  // While the scene covers the page, keep the 2D page out of reach: no scrolling behind it and
  // no focus or screen-reader access to content the visitor cannot see. The HTML stays in the
  // document, so crawlers still read it.
  useEffect(() => {
    if (!isActive) return
    const page = document.getElementById('root')
    const html = document.documentElement
    const previousOverflow = html.style.overflow
    html.style.overflow = 'hidden'
    if (page) page.inert = true
    return () => {
      html.style.overflow = previousOverflow
      if (page) page.inert = false
    }
  }, [isActive])

  if (!isActive) return null

  return createPortal(
    <div role="img" aria-label={SCENE_LABEL} className="fixed inset-0 z-[1000]">
      <Suspense fallback={<SceneLoader />}>
        <Scene3D />
      </Suspense>
    </div>,
    document.body,
  )
}

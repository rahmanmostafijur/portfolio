import { useEffect, useRef } from 'react'
import { useScrollProgress } from '@/three/descent/useScrollProgress'
import TitleOverlay from '@/three/descent/TitleOverlay'
import Scene3D from '@/three/Scene3D'
import { DESCENT } from '@/three/sceneConfig'

const SCENE_LABEL = 'Interactive 3D scene: a character standing on a low mound, surrounded by rings of floating project screens'

/**
 * The whole 3D experience: the canvas, the HTML title over it, and an invisible scroll container on
 * top. Scrolling the container (mouse wheel, trackpad, arrow keys, Page Down, Space) is what drives
 * the camera down; the container is tall but empty, so it is only a way to measure "how far".
 * This is the lazy-loaded chunk: three.js and React Three Fiber arrive only with this module.
 */
export default function Experience3D() {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLDivElement>(null)
  const progress = useScrollProgress(scrollerRef)

  // The rest of the page is inert while this is open, so focus would otherwise fall to nowhere and
  // the keyboard could not scroll. Start with the scroller focused.
  useEffect(() => {
    scrollerRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className="absolute inset-0">
      {/* The label sits on the canvas alone: an image role would hide the title text from screen readers */}
      <div role="img" aria-label={SCENE_LABEL} className="absolute inset-0">
        <Scene3D progress={progress} title={titleRef} />
      </div>
      <TitleOverlay ref={titleRef} />
      <div
        ref={scrollerRef}
        tabIndex={0}
        role="region"
        aria-label="Scroll down to descend into the scene"
        className="absolute inset-0 z-20 overflow-y-auto overscroll-contain outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div aria-hidden style={{ height: `${(1 + DESCENT.scrollScreens) * 100}vh` }} />
      </div>
    </div>
  )
}

import { useEffect, useRef, type RefObject } from 'react'
import { scrollProgress } from '@/three/descent/descent'

/**
 * Tracks how far a scroll container has been scrolled, as a number from 0 to 1.
 *
 * The value lives in a ref, not in state: it changes on every scroll event, and re-rendering React
 * that often would be wasteful when the only reader is the render loop, which reads it every frame.
 * It is recomputed when the container is resized, because the scrollable distance changes with it.
 */
export function useScrollProgress(scroller: RefObject<HTMLElement | null>): RefObject<number> {
  const progress = useRef(0)

  useEffect(() => {
    const element = scroller.current
    if (!element) return

    const update = (): void => {
      progress.current = scrollProgress(element.scrollTop, element.scrollHeight, element.clientHeight)
    }
    update()
    element.addEventListener('scroll', update, { passive: true })
    const resizeObserver = new ResizeObserver(update)
    resizeObserver.observe(element)

    return () => {
      element.removeEventListener('scroll', update)
      resizeObserver.disconnect()
    }
  }, [scroller])

  return progress
}

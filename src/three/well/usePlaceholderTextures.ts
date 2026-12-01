import { useEffect, useState } from 'react'
import type { CanvasTexture } from 'three'
import { drawPlaceholder, PLACEHOLDER_FONT, type PlaceholderSpec } from '@/three/well/placeholderTexture'

/**
 * Builds one placeholder texture per screen, once the page font is ready, and frees them on unmount.
 * Returns null until they exist, so the screens can show a plain dark face in the meantime.
 * `specs` must keep the same identity between renders, so create it once (for example in a memo).
 */
export function usePlaceholderTextures(specs: readonly PlaceholderSpec[]): ReadonlyMap<string, CanvasTexture> | null {
  const [textures, setTextures] = useState<ReadonlyMap<string, CanvasTexture> | null>(null)

  useEffect(() => {
    let isCancelled = false
    let created: CanvasTexture[] = []

    // A font that fails to load is not worth losing the screens over: draw with the fallback face
    void document.fonts
      .load(PLACEHOLDER_FONT)
      .catch(() => undefined)
      .then(() => {
        if (isCancelled) return
        created = specs.map(drawPlaceholder)
        setTextures(new Map(specs.map((spec, i) => [spec.key, created[i]])))
      })

    return () => {
      isCancelled = true
      created.forEach((texture) => texture.dispose())
      setTextures(null)
    }
  }, [specs])

  return textures
}

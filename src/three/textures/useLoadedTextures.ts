import { useEffect, useState } from 'react'
import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from 'three'

export interface TextureSpec {
  url: string
  /** True for pictures (read as colour); false for data such as normal and bump maps */
  isColor: boolean
  /** How many times the texture tiles across the surface's UV range */
  repeat: number
}

export interface LoadedTextures<K extends string> {
  textures: Record<K, Texture> | null
  /** True if any file failed to load, so the caller can fall back to plain colours */
  hasFailed: boolean
}

const MAX_ANISOTROPY = 8

async function loadTexture(spec: TextureSpec): Promise<Texture> {
  const texture = await new TextureLoader().loadAsync(spec.url)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(spec.repeat, spec.repeat)
  texture.anisotropy = MAX_ANISOTROPY
  if (spec.isColor) texture.colorSpace = SRGBColorSpace
  return texture
}

/**
 * Loads baked texture files (see `npm run bake:textures`) once, and frees them on unmount.
 * Textures are not released with the materials that use them, so this must do it explicitly.
 * `specs` must keep the same identity between renders, so define it outside the component.
 *
 * When the effect is torn down, the state is reset along with the disposal, so nothing keeps
 * rendering a texture that has been freed. If any file fails, the ones that did load are freed too.
 */
export function useLoadedTextures<K extends string>(specs: Record<K, TextureSpec>): LoadedTextures<K> {
  const [state, setState] = useState<LoadedTextures<K>>({ textures: null, hasFailed: false })

  useEffect(() => {
    let isCancelled = false
    let live: Texture[] = []
    const keys = Object.keys(specs) as K[]

    void Promise.allSettled(keys.map((key) => loadTexture(specs[key]))).then((results) => {
      const loaded = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
      const failure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')

      if (isCancelled || failure) {
        loaded.forEach((texture) => texture.dispose())
        if (!isCancelled) {
          console.error('Could not load the scene textures; using plain colours instead.', failure?.reason)
          setState({ textures: null, hasFailed: true })
        }
        return
      }

      live = loaded
      const textures = Object.fromEntries(keys.map((key, i) => [key, loaded[i]])) as Record<K, Texture>
      setState({ textures, hasFailed: false })
    })

    return () => {
      isCancelled = true
      live.forEach((texture) => texture.dispose())
      setState({ textures: null, hasFailed: false })
    }
  }, [specs])

  return state
}

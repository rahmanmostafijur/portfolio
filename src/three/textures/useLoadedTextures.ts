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
 */
export function useLoadedTextures<K extends string>(specs: Record<K, TextureSpec>): LoadedTextures<K> {
  const [state, setState] = useState<LoadedTextures<K>>({ textures: null, hasFailed: false })

  useEffect(() => {
    let isCancelled = false
    let loaded: Texture[] = []
    const keys = Object.keys(specs) as K[]

    Promise.all(keys.map((key) => loadTexture(specs[key])))
      .then((list) => {
        loaded = list
        if (isCancelled) {
          list.forEach((texture) => texture.dispose())
          return
        }
        const textures = Object.fromEntries(keys.map((key, i) => [key, list[i]])) as Record<K, Texture>
        setState({ textures, hasFailed: false })
      })
      .catch((error: unknown) => {
        if (isCancelled) return
        console.error('Could not load the scene textures; using plain colours instead.', error)
        setState({ textures: null, hasFailed: true })
      })

    return () => {
      isCancelled = true
      loaded.forEach((texture) => texture.dispose())
    }
  }, [specs])

  return state
}

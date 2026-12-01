import { Box3, Group, Vector3, type AnimationClip } from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { fitToHeight, isGlb, pickClip } from '@/three/character/characterModel'

export interface LoadedCharacter {
  /** The model, already sized to stand on y = 0 and centred on the vertical axis */
  root: Group
  clip: AnimationClip | undefined
}

/**
 * Downloads and prepares the character model. Resolves to null when there is no model yet, so the
 * caller keeps the placeholder; throws when a file is there but cannot be read.
 * The model may be Meshopt-compressed (see `npm run optimize:model`), so the decoder is attached.
 */
export async function loadCharacter(
  url: string,
  targetHeight: number,
  signal: AbortSignal,
): Promise<LoadedCharacter | null> {
  const response = await fetch(url, { signal })
  if (!response.ok) return null
  const bytes = await response.arrayBuffer()
  if (!isGlb(bytes)) return null

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(bytes, '')

  const bounds = new Box3().setFromObject(gltf.scene)
  const center = bounds.getCenter(new Vector3())
  const { scale, offsetY } = fitToHeight(bounds.min.y, bounds.max.y, targetHeight)
  gltf.scene.scale.setScalar(scale)
  gltf.scene.position.set(-center.x * scale, offsetY, -center.z * scale)

  const root = new Group()
  root.add(gltf.scene)
  return { root, clip: pickClip(gltf.animations) }
}

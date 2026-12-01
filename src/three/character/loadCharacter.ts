import { Box3, Group, SkinnedMesh, Vector3, type AnimationClip } from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { fitToHeight, isGlb, pickClip } from '@/three/character/characterModel'
import { disposeModel } from '@/three/character/disposeModel'
import { softenCharacterMaterials, type MaterialSoftness } from '@/three/character/softenMaterials'

export interface LoadedCharacter {
  /** The model, already sized to stand on y = 0 and centred on the vertical axis */
  root: Group
  clip: AnimationClip | undefined
}

/**
 * Downloads and prepares the character model.
 *
 * Resolves to null when there is simply no model yet (a 404, or a host answering with its home
 * page), or when the load was cancelled, so the caller keeps the placeholder quietly.
 * Throws when something is there but unusable (a server error, a truncated or wrong-format file),
 * so the caller can say why instead of silently showing the placeholder.
 *
 * The model may be Meshopt-compressed (see `npm run optimize:model`), so the decoder is attached.
 */
export async function loadCharacter(
  url: string,
  targetHeight: number,
  softness: MaterialSoftness,
  signal: AbortSignal,
): Promise<LoadedCharacter | null> {
  const response = await fetch(url, { signal })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`The character model request failed with status ${response.status}`)

  const bytes = await response.arrayBuffer()
  if (signal.aborted) return null
  if (!isGlb(bytes)) {
    // Vercel's catch-all rewrite answers a missing file with index.html and status 200
    const contentType = response.headers.get('content-type') ?? 'unknown'
    if (contentType.includes('text/html')) return null
    throw new Error(`The character model is not a binary glTF (content type ${contentType}, ${bytes.byteLength} bytes)`)
  }

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(bytes, '')

  const root = new Group()
  root.add(gltf.scene)
  if (signal.aborted) {
    disposeModel(root)
    return null
  }

  const bounds = new Box3().setFromObject(gltf.scene)
  const center = bounds.getCenter(new Vector3())
  const { scale, offsetY } = fitToHeight(bounds.min.y, bounds.max.y, targetHeight)
  gltf.scene.scale.setScalar(scale)
  gltf.scene.position.set(-center.x * scale, offsetY, -center.z * scale)

  // A skinned mesh's bounds come from its rest pose, so an animated limb could be culled at the
  // screen edge. The model is one small object that is always on screen, so never cull it.
  gltf.scene.traverse((object) => {
    if (object instanceof SkinnedMesh) object.frustumCulled = false
  })
  softenCharacterMaterials(gltf.scene, softness)

  return { root, clip: pickClip(gltf.animations) }
}

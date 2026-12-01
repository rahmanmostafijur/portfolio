import { Mesh, MeshStandardMaterial, type Material, type Object3D } from 'three'

export interface MaterialSoftness {
  /** Roughness given to every material: higher gives a softer, wider, dimmer highlight */
  roughness: number
  metalness: number
  /** Strength of the normal map, 1 being as authored; lower eases fine surface detail */
  normalScale: number
  /**
   * Multiplier on every material's albedo (1 leaves it as authored). The scene's lights are strong, so
   * that rock and floor read well, and skin or a white shirt lit by them would come out several times
   * brighter than the bloom threshold and glow. Scaling the character's own albedo down keeps him
   * below it without touching the lights the rest of the scene depends on.
   */
  brightness: number
}

const materialsOf = (mesh: Mesh): Material[] => (Array.isArray(mesh.material) ? mesh.material : [mesh.material])

/**
 * Makes the character's skin and clothes look soft instead of hard-edged, and sets up shadow casting.
 *
 * The avatar ships with metalness 1 and a sharp roughness map. Skin and cloth are not metal, and with
 * those values every light gives a small hard highlight that reads as plastic or wet. Metalness goes to
 * zero, and the roughness and metalness maps (which would otherwise override these values per pixel)
 * are dropped for one even, soft roughness. The normal map is kept but eased.
 *
 * Solid meshes cast shadows; blended ones (the hair cards) do not, since a shadow map ignores their
 * transparency and would cast a hard-edged card-shaped shadow. Changes the materials in place, so call
 * it once per model: the brightness multiplies the albedo, and would compound if repeated.
 */
export function softenCharacterMaterials(root: Object3D, softness: MaterialSoftness): void {
  // A material can be shared by several meshes; it must be scaled once, not once per mesh
  const done = new Set<Material>()
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const materials = materialsOf(object)
    for (const material of materials) {
      if (!(material instanceof MeshStandardMaterial) || done.has(material)) continue
      done.add(material)
      material.color.multiplyScalar(softness.brightness)
      material.metalness = softness.metalness
      material.metalnessMap = null
      material.roughness = softness.roughness
      material.roughnessMap = null
      material.normalScale.setScalar(softness.normalScale)
      material.needsUpdate = true
    }
    object.castShadow = !materials.some((material) => material.transparent)
  })
}

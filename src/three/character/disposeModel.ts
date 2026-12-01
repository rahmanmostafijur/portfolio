import { Mesh, Texture, type Object3D } from 'three'

/**
 * Frees the GPU memory of a loaded model: geometry, materials and every texture they use.
 * Models loaded by hand are not tracked by React Three Fiber, so this must be called explicitly.
 */
export function disposeModel(root: Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) value.dispose()
      }
      material.dispose()
    }
  })
}

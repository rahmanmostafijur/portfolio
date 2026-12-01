import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three'
import { describe, expect, test } from 'vitest'
import { softenCharacterMaterials } from '@/three/character/softenMaterials'

const softness = { roughness: 0.8, metalness: 0, normalScale: 0.6, brightness: 1 }

/** A mesh like the ones in the avatar: fully metallic factors, and a sharp roughness map */
function shinyMesh(overrides: Partial<MeshStandardMaterial> = {}): Mesh {
  const material = new MeshStandardMaterial({ metalness: 1, roughness: 0.2, ...overrides })
  return new Mesh(new BoxGeometry(), material)
}

describe('softenCharacterMaterials', () => {
  test('removes metalness and raises roughness, so highlights are soft and even', () => {
    const mesh = shinyMesh()
    softenCharacterMaterials(new Group().add(mesh), softness)
    const material = mesh.material as MeshStandardMaterial
    expect(material.metalness).toBe(0)
    expect(material.roughness).toBe(0.8)
  })

  test('drops the sharp roughness and metalness maps, which would override those values', () => {
    const mesh = shinyMesh()
    const material = mesh.material as MeshStandardMaterial
    // The maps themselves are not needed to see that they are cleared
    material.roughnessMap = {} as never
    material.metalnessMap = {} as never
    softenCharacterMaterials(new Group().add(mesh), softness)
    expect(material.roughnessMap).toBeNull()
    expect(material.metalnessMap).toBeNull()
  })

  test('scales the albedo by the brightness, so strong lights cannot push skin and shirt past what bloom allows', () => {
    const mesh = shinyMesh()
    softenCharacterMaterials(new Group().add(mesh), { ...softness, brightness: 0.25 })
    const { r, g, b } = (mesh.material as MeshStandardMaterial).color
    expect([r, g, b]).toEqual([0.25, 0.25, 0.25])
  })

  test('scales a material shared by several meshes once, not once per mesh', () => {
    const shared = new MeshStandardMaterial({ metalness: 1 })
    const [first, second] = [new Mesh(new BoxGeometry(), shared), new Mesh(new BoxGeometry(), shared)]
    softenCharacterMaterials(new Group().add(first, second), { ...softness, brightness: 0.5 })
    expect(shared.color.r).toBe(0.5)
  })

  test('leaves the albedo alone at a brightness of 1', () => {
    const mesh = shinyMesh()
    softenCharacterMaterials(new Group().add(mesh), softness)
    expect((mesh.material as MeshStandardMaterial).color.r).toBe(1)
  })

  test('eases the normal map so fine detail does not look etched', () => {
    const mesh = shinyMesh()
    softenCharacterMaterials(new Group().add(mesh), softness)
    const { x, y } = (mesh.material as MeshStandardMaterial).normalScale
    expect([x, y]).toEqual([0.6, 0.6])
  })

  test('reaches nested meshes and meshes with several materials', () => {
    const inner = shinyMesh()
    const multi = new Mesh(new BoxGeometry(), [new MeshStandardMaterial({ metalness: 1 }), new MeshStandardMaterial({ metalness: 1 })])
    const root = new Group().add(new Group().add(inner), multi)
    softenCharacterMaterials(root, softness)
    expect((inner.material as MeshStandardMaterial).metalness).toBe(0)
    for (const material of multi.material as MeshStandardMaterial[]) expect(material.metalness).toBe(0)
  })

  test('lets solid meshes cast shadows, but not blended ones such as hair cards', () => {
    const solid = shinyMesh()
    const hair = shinyMesh({ transparent: true })
    softenCharacterMaterials(new Group().add(solid, hair), softness)
    expect(solid.castShadow).toBe(true)
    expect(hair.castShadow).toBe(false)
  })

  test('leaves materials of other kinds alone', () => {
    const material = { metalness: 1, roughness: 0.1, isMaterial: true } as never
    const mesh = new Mesh(new BoxGeometry(), material)
    expect(() => softenCharacterMaterials(new Group().add(mesh), softness)).not.toThrow()
    expect((mesh.material as unknown as { metalness: number }).metalness).toBe(1)
  })
})

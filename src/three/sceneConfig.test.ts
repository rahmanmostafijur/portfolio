import { describe, expect, test } from 'vitest'
import { generateRock } from '@/three/rock/generateRock'
import {
  CAMERA,
  CHARACTER_ANIMATION,
  CHARACTER_HEIGHT,
  CHARACTER_MOTION,
  GLOW,
  ROCK_OPTIONS,
  ROCK_TOP_Y,
} from '@/three/sceneConfig'

const toDegrees = (radians: number): number => (radians * 180) / Math.PI

// These check the intent of the scene's numbers, so a later tweak cannot quietly lose the look.
describe('the rock is a rugged peak', () => {
  const summitRadius = ROCK_OPTIONS.plateauRadius * ROCK_OPTIONS.radius

  test('has a summit just big enough for his feet', () => {
    expect(summitRadius).toBeGreaterThanOrEqual(0.35)
    expect(summitRadius).toBeLessThanOrEqual(0.6)
  })

  test('is small and tall, not a wide mound', () => {
    expect(ROCK_OPTIONS.radius).toBeLessThanOrEqual(3.2)
    expect(ROCK_OPTIONS.height / ROCK_OPTIONS.radius).toBeGreaterThanOrEqual(0.9)
  })

  test('has steep flanks: an average of at least 45 degrees from the summit to the foot', () => {
    const run = ROCK_OPTIONS.radius - summitRadius
    expect(toDegrees(Math.atan2(ROCK_OPTIONS.height, run))).toBeGreaterThanOrEqual(45)
  })

  test('has ridges, ledges and cracks, on a mesh dense enough to show them', () => {
    expect(ROCK_OPTIONS.ridgeAmplitude).toBeGreaterThan(0)
    expect(ROCK_OPTIONS.ledgeStrength).toBeGreaterThan(0)
    expect(ROCK_OPTIONS.crackDepth).toBeGreaterThan(0)
    expect(ROCK_OPTIONS.rings * ROCK_OPTIONS.segments).toBeGreaterThanOrEqual(5000)
  })

  test('builds a clean mesh: a flat summit at exactly the standing height, and no folded triangles', () => {
    const mesh = generateRock(ROCK_OPTIONS)
    expect(mesh.topHeight).toBe(ROCK_OPTIONS.height)
    expect(ROCK_TOP_Y).toBeLessThan(ROCK_OPTIONS.height)

    const flatRadius = summitRadius * 0.95
    let flatVertices = 0
    for (let i = 0; i < mesh.positions.length / 3; i++) {
      if (Math.hypot(mesh.positions[i * 3], mesh.positions[i * 3 + 2]) <= flatRadius) {
        flatVertices++
        // Positions are stored as 32-bit floats, so compare with the height rounded the same way
        expect(mesh.positions[i * 3 + 1]).toBe(Math.fround(ROCK_OPTIONS.height))
      }
    }
    expect(flatVertices).toBeGreaterThan(8)

    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]]
      const area =
        (mesh.positions[b * 3 + 2] - mesh.positions[a * 3 + 2]) * (mesh.positions[c * 3] - mesh.positions[a * 3]) -
        (mesh.positions[b * 3] - mesh.positions[a * 3]) * (mesh.positions[c * 3 + 2] - mesh.positions[a * 3 + 2])
      expect(area).toBeGreaterThan(0)
    }
  })
})

describe('the final camera', () => {
  const [, cameraY, cameraZ] = CAMERA.finalPosition
  const [, targetY] = CAMERA.finalTarget

  test('is low, below the summit the character stands on', () => {
    expect(cameraY).toBeLessThan(ROCK_TOP_Y)
  })

  test('is close enough that the character fills about half the height of the frame', () => {
    const middleOfCharacterY = ROCK_TOP_Y + CHARACTER_HEIGHT / 2
    const distance = Math.hypot(cameraZ, middleOfCharacterY - cameraY)
    const share = CHARACTER_HEIGHT / (2 * distance * Math.tan((CAMERA.fov * Math.PI) / 360))
    expect(share).toBeGreaterThanOrEqual(0.4)
    expect(share).toBeLessThanOrEqual(0.6)
  })

  test('looks slightly up at the character on the summit', () => {
    const pitch = toDegrees(Math.atan2(targetY - cameraY, cameraZ))
    expect(pitch).toBeGreaterThanOrEqual(10)
    expect(pitch).toBeLessThanOrEqual(35)
    // The target is on him, between his feet and the top of his head
    expect(targetY).toBeGreaterThan(ROCK_TOP_Y)
    expect(targetY).toBeLessThan(ROCK_TOP_Y + CHARACTER_HEIGHT)
  })
})

describe('the glow follows the character up the peak', () => {
  test('sits behind him at about chest height on the summit', () => {
    expect(GLOW.position[1]).toBeGreaterThan(ROCK_TOP_Y)
    expect(GLOW.position[1]).toBeLessThan(ROCK_TOP_Y + CHARACTER_HEIGHT)
    expect(GLOW.position[2]).toBeLessThan(0)
  })
})

describe('the character motion and idle clip settings', () => {
  test('turn slowly: a full cycle in 10 to 15 seconds, by a modest angle', () => {
    expect(CHARACTER_MOTION.periodSeconds).toBeGreaterThanOrEqual(10)
    expect(CHARACTER_MOTION.periodSeconds).toBeLessThanOrEqual(15)
    expect(CHARACTER_MOTION.bodyYawDegrees + CHARACTER_MOTION.headYawDegrees).toBeLessThanOrEqual(30)
  })

  test('name the clip file and the clip inside the model, so swapping is one edit', () => {
    expect(CHARACTER_ANIMATION.sourceFile).toMatch(/\.fbx$/i)
    expect(CHARACTER_ANIMATION.clipName.length).toBeGreaterThan(0)
  })
})

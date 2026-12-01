import { useEffect, useRef, useState } from 'react'
import { AnimationMixer, Quaternion, Vector3, type Group, type Object3D } from 'three'
import { useFrame } from '@react-three/fiber'
import { disposeModel } from '@/three/character/disposeModel'
import { loadCharacter, type LoadedCharacter } from '@/three/character/loadCharacter'
import { lookAround } from '@/three/character/lookAround'
import PlaceholderCharacter from '@/three/PlaceholderCharacter'
import { CHARACTER_HEIGHT, CHARACTER_MATERIAL, CHARACTER_MOTION, CHARACTER_URL } from '@/three/sceneConfig'

/** Longest time step one frame may advance, so returning to a hidden tab cannot make the animation jump */
const MAX_FRAME_SECONDS = 0.1

/** Bone names in the Mixamo-style rig the avatar uses */
const NECK_BONE = 'Neck'
const HEAD_BONE = 'Head'
/** The neck takes this share of the head turn and the head the rest, so the twist is spread along them */
const NECK_SHARE = 0.4

const WORLD_UP = new Vector3(0, 1, 0)
// Scratch objects, reused every frame so the render loop allocates nothing
const parentRotation = new Quaternion()
const localUp = new Vector3()
const twist = new Quaternion()

/**
 * Turns a bone by `angle` about the world's vertical axis, on top of whatever the animation set.
 * The axis is converted into the bone's parent space first, so this works whatever way the rig's own
 * bone axes point.
 */
function twistAboutWorldUp(bone: Object3D, angle: number): void {
  const parent = bone.parent
  if (!parent) return
  parent.updateWorldMatrix(true, false)
  parent.getWorldQuaternion(parentRotation).invert()
  localUp.copy(WORLD_UP).applyQuaternion(parentRotation)
  twist.setFromAxisAngle(localUp, angle)
  bone.quaternion.premultiply(twist)
}

interface CharacterProps {
  /** Where the feet touch the ground */
  position: [number, number, number]
}

/**
 * The character: the model from /models/character.glb with its animation looping, or the simple
 * placeholder while there is no model (or while it is still downloading).
 *
 * A slow turn is laid over the idle clip (see lookAround): the whole body swings a little left and
 * right, and the neck and head lead it. The clip is played first each frame and the turn is added
 * after, because the clip sets every bone it animates from scratch.
 */
export default function Character({ position }: CharacterProps) {
  const [model, setModel] = useState<LoadedCharacter | null>(null)
  const mixer = useRef<AnimationMixer | null>(null)
  const body = useRef<Group>(null)
  const bones = useRef<{ neck: Object3D | null; head: Object3D | null }>({ neck: null, head: null })
  const elapsed = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    loadCharacter(CHARACTER_URL, CHARACTER_HEIGHT, CHARACTER_MATERIAL, controller.signal)
      .then((loaded) => {
        if (!controller.signal.aborted) setModel(loaded)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        // A model file exists but could not be used: keep the placeholder, and say why
        console.error('Could not load the character model; showing the placeholder instead.', error)
      })
    return () => controller.abort()
  }, [])

  // Loops the model's animation clip, and frees everything when the model is replaced or removed
  useEffect(() => {
    if (!model) return
    const animationMixer = new AnimationMixer(model.root)
    if (model.clip) animationMixer.clipAction(model.clip).play()
    mixer.current = animationMixer
    bones.current = {
      neck: model.root.getObjectByName(NECK_BONE) ?? null,
      head: model.root.getObjectByName(HEAD_BONE) ?? null,
    }
    elapsed.current = 0
    return () => {
      animationMixer.stopAllAction()
      animationMixer.uncacheRoot(model.root)
      mixer.current = null
      bones.current = { neck: null, head: null }
      disposeModel(model.root)
    }
  }, [model])

  useFrame((_, deltaSeconds) => {
    const step = Math.min(deltaSeconds, MAX_FRAME_SECONDS)
    mixer.current?.update(step)
    if (!mixer.current) return

    elapsed.current += step
    const turn = lookAround(elapsed.current, CHARACTER_MOTION)
    if (body.current) body.current.rotation.y = turn.bodyYaw
    if (bones.current.neck) twistAboutWorldUp(bones.current.neck, turn.headYaw * NECK_SHARE)
    if (bones.current.head) twistAboutWorldUp(bones.current.head, turn.headYaw * (1 - NECK_SHARE))
  })

  return (
    <group position={position}>
      <group ref={body}>
        {model ? <primitive object={model.root} /> : <PlaceholderCharacter position={[0, 0, 0]} />}
      </group>
    </group>
  )
}

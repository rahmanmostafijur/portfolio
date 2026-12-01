import { useEffect, useRef, useState } from 'react'
import { AnimationMixer } from 'three'
import { useFrame } from '@react-three/fiber'
import { disposeModel } from '@/three/character/disposeModel'
import { loadCharacter, type LoadedCharacter } from '@/three/character/loadCharacter'
import PlaceholderCharacter from '@/three/PlaceholderCharacter'
import { CHARACTER_HEIGHT, CHARACTER_URL } from '@/three/sceneConfig'

/** Longest time step one frame may advance, so returning to a hidden tab cannot make the animation jump */
const MAX_FRAME_SECONDS = 0.1

interface CharacterProps {
  /** Where the feet touch the ground */
  position: [number, number, number]
}

/**
 * The character: the model from /models/character.glb with its animation looping, or the simple
 * placeholder while there is no model (or while it is still downloading).
 */
export default function Character({ position }: CharacterProps) {
  const [model, setModel] = useState<LoadedCharacter | null>(null)
  const mixer = useRef<AnimationMixer | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    loadCharacter(CHARACTER_URL, CHARACTER_HEIGHT, controller.signal)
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
    return () => {
      animationMixer.stopAllAction()
      animationMixer.uncacheRoot(model.root)
      mixer.current = null
      disposeModel(model.root)
    }
  }, [model])

  useFrame((_, deltaSeconds) => {
    mixer.current?.update(Math.min(deltaSeconds, MAX_FRAME_SECONDS))
  })

  return (
    <group position={position}>
      {model ? <primitive object={model.root} /> : <PlaceholderCharacter position={[0, 0, 0]} />}
    </group>
  )
}

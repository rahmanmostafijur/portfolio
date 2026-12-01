import { CHARACTER_SCALE, PALETTE } from '@/three/sceneConfig'

interface PlaceholderCharacterProps {
  /** Where the feet touch the ground */
  position: [number, number, number]
}

/** Stand-in figure (capsule body, sphere head) used until /models/character.glb exists. */
export default function PlaceholderCharacter({ position }: PlaceholderCharacterProps) {
  return (
    <group position={position} scale={CHARACTER_SCALE}>
      {/* Capsule height is length + 2 * radius = 1.3, so its centre sits 0.65 above the feet */}
      <mesh position={[0, 0.65, 0]}>
        <capsuleGeometry args={[0.3, 0.7, 4, 12]} />
        <meshStandardMaterial color={PALETTE.characterBody} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <sphereGeometry args={[0.26, 16, 12]} />
        <meshStandardMaterial color={PALETTE.characterHead} roughness={0.7} />
      </mesh>
    </group>
  )
}

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Float } from '@react-three/drei'
import * as THREE from 'three'
import { Embers } from './Embers'
import { RuneRing, SigilDisc } from './Sigil'

/** Arcane countdown engine: nested rune rings whose speed rises as the target approaches. */
export function DoomClock({ target }: { target: number }) {
  const core = useRef<THREE.Mesh>(null)
  const crown = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    const left = Math.max(0, target - Date.now())
    const urgency = 1 + 3 * Math.exp(-left / (1000 * 60 * 60 * 24 * 7)) // spins harder in the final week
    if (core.current) {
      core.current.rotation.y += dt * 0.4 * urgency
      core.current.rotation.x = Math.sin(clock.elapsedTime * 0.5) * 0.2
      const pulse = 1 + Math.sin(clock.elapsedTime * 2 * urgency) * 0.04
      core.current.scale.setScalar(pulse)
    }
    if (crown.current) crown.current.rotation.y -= dt * 0.15 * urgency
  })
  return (
    <>
      <ambientLight intensity={0.3} />
      <pointLight position={[0, 0, 4]} intensity={40} color="#3dff9a" />
      <directionalLight position={[-4, 6, 3]} intensity={1.6} color="#f0cf6a" />
      <Float speed={1} floatIntensity={0.6}>
        <mesh ref={core}>
          <dodecahedronGeometry args={[1.4, 0]} />
          <meshStandardMaterial color="#1a201e" metalness={1} roughness={0.25} emissive="#0b4a2a" emissiveIntensity={1.2} flatShading />
        </mesh>
        <mesh scale={1.55}>
          <dodecahedronGeometry args={[1.4, 0]} />
          <meshBasicMaterial color="#3dff9a" wireframe transparent opacity={0.25} toneMapped={false} />
        </mesh>
      </Float>
      <group ref={crown}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2]} rotation={[0, -a, Math.PI / 4]}>
              <octahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial color="#f0cf6a" metalness={1} roughness={0.2} emissive="#7a5d0f" emissiveIntensity={1.5} />
            </mesh>
          )
        })}
      </group>
      <RuneRing radius={2.6} height={0.3} speed={0.5} seed={1} />
      <RuneRing radius={3.8} height={0.25} speed={-0.3} seed={2} color="#f0cf6a" tilt={[0.35, 0, 0]} />
      <RuneRing radius={5} height={0.2} speed={0.18} seed={3} tilt={[-0.25, 0, 0.2]} opacity={0.6} />
      <SigilDisc size={13} position={[0, 0, -3]} opacity={0.28} />
      <Embers count={500} radius={14} height={22} />
    </>
  )
}

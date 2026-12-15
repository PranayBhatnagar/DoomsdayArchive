import { useMemo, useRef } from 'react'
import { useFrame, type ThreeElements } from '@react-three/fiber'
import * as THREE from 'three'
import { runeStripTexture, sigilTexture } from './textures'

/** A rotating ring of runes (cylinder band, both faces, additive glow). */
export function RuneRing({ radius = 3, height = 0.35, speed = 0.2, color = '#3dff9a', seed = 3, tilt = [0, 0, 0] as [number, number, number], opacity = 0.9 }) {
  const ref = useRef<THREE.Mesh>(null)
  const tex = useMemo(() => {
    const t = runeStripTexture(seed, 48, color).clone()
    t.needsUpdate = true
    t.repeat.set(Math.max(1, Math.round(radius)), 1)
    return t
  }, [seed, color, radius])
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * speed })
  return (
    <group rotation={tilt}>
      <mesh ref={ref}>
        <cylinderGeometry args={[radius, radius, height, 96, 1, true]} />
        <meshBasicMaterial map={tex} transparent opacity={opacity} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} color={color} />
      </mesh>
    </group>
  )
}

/** Flat glowing sigil decal, slowly turning; `pulse` breathes its intensity. */
export function SigilDisc({ size = 10, speed = 0.05, opacity = 0.65, pulse = true, ...props }: { size?: number; speed?: number; opacity?: number; pulse?: boolean } & ThreeElements['mesh']) {
  const ref = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const tex = useMemo(() => sigilTexture(1024), [])
  useFrame(({ clock }, dt) => {
    if (ref.current) ref.current.rotation.z += dt * speed
    if (mat.current && pulse) mat.current.opacity = opacity * (0.75 + 0.25 * Math.sin(clock.elapsedTime * 1.3))
  })
  return (
    <mesh ref={ref} {...props}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial ref={mat} map={tex} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

import { useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Float, Torus } from '@react-three/drei'
import * as THREE from 'three'
import { Embers } from './Embers'
import { RuneRing, SigilDisc } from './Sigil'

export const STONE_COLORS: Record<string, string> = {
  space: '#3f8cff', mind: '#ffd23f', reality: '#ff2e3c', power: '#b04dff', time: '#2dff7a', soul: '#ff8a1e',
}
export function stoneColor(name: string, fallback?: string | null) {
  const k = Object.keys(STONE_COLORS).find((k) => name.toLowerCase().includes(k))
  return fallback && /^#/.test(fallback) ? fallback : k ? STONE_COLORS[k] : '#3dff9a'
}

function Gem({ name, color, index, count, selected, anySelected, onSelect }: { name: string; color: string; index: number; count: number; selected: boolean; anySelected: boolean; onSelect: (i: number) => void }) {
  const ref = useRef<THREE.Group>(null)
  const angle = useRef((index / count) * Math.PI * 2)
  const [hover, setHover] = useState(false)
  const geo = useMemo(() => (index % 2 ? new THREE.OctahedronGeometry(0.75, 0) : new THREE.IcosahedronGeometry(0.72, 0)), [index])
  useFrame((_, dt) => {
    if (!ref.current) return
    angle.current += dt * (anySelected ? 0.05 : 0.22)
    const r = 4.4
    const target = selected ? new THREE.Vector3(0, 0.4, 1.4) : new THREE.Vector3(Math.cos(angle.current) * r, Math.sin(angle.current * 2) * 0.35, Math.sin(angle.current) * r)
    ref.current.position.lerp(target, selected ? 0.08 : 0.2)
    ref.current.rotation.y += dt * (selected ? 1.2 : 0.5)
    ref.current.rotation.x += dt * 0.3
    const s = selected ? 2.1 : hover ? 1.25 : 1
    ref.current.scale.lerp(new THREE.Vector3(s, s, s), 0.1)
  })
  return (
    <group ref={ref} name={name}>
      <mesh
        geometry={geo}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
        onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(index) }}
      >
        <meshPhysicalMaterial color={color} transmission={0.92} thickness={1.4} roughness={0.08} ior={1.8} metalness={0} iridescence={0.6} iridescenceIOR={1.4} clearcoat={1} emissive={color} emissiveIntensity={selected ? 0.55 : 0.25} flatShading />
      </mesh>
      {/* inner core light — this is what blooms */}
      <mesh scale={0.32}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <pointLight color={color} intensity={selected ? 25 : 6} distance={6} />
    </group>
  )
}

/** Six Infinity Stones orbiting a molten gold forge ring. Click one to pull it into the core. */
export function StoneForge({ stones, selected, onSelect }: { stones: { name: string; color?: string | null }[]; selected: number | null; onSelect: (i: number) => void }) {
  const ring = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => { if (ring.current) ring.current.rotation.z += dt * 0.15 })
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[5, 8, 5]} intensity={2} color="#fff3c4" />
      <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.4}>
        <group rotation={[Math.PI / 2.35, 0, 0]}>
          <Torus ref={ring} args={[4.4, 0.09, 24, 200]}>
            <meshStandardMaterial color="#c9a227" metalness={1} roughness={0.2} emissive="#6b4c00" emissiveIntensity={0.8} />
          </Torus>
          <Torus args={[3.3, 0.03, 12, 160]}>
            <meshBasicMaterial color="#3dff9a" toneMapped={false} />
          </Torus>
        </group>
      </Float>
      {stones.map((s, i) => (
        <Gem key={s.name} name={s.name} color={stoneColor(s.name, s.color)} index={i} count={stones.length} selected={selected === i} anySelected={selected != null} onSelect={onSelect} />
      ))}
      <RuneRing radius={5.6} height={0.4} speed={0.12} seed={42} color="#f0cf6a" opacity={0.6} tilt={[Math.PI / 2.35 - Math.PI / 2, 0, 0]} />
      <SigilDisc size={16} rotation={[-Math.PI / 2.35, 0, 0]} position={[0, -0.2, 0]} opacity={0.45} />
      <Embers count={500} radius={14} height={20} size={0.45} />
    </>
  )
}

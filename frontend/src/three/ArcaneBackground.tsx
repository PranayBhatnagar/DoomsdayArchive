import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Stage } from './Stage'
import { Embers } from './Embers'
import { RuneRing, SigilDisc } from './Sigil'

function Rig() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ pointer, clock }) => {
    if (!g.current) return
    // Gentle parallax toward the pointer + scroll-linked descent.
    const scroll = window.scrollY / Math.max(1, document.body.scrollHeight - window.innerHeight)
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, pointer.x * 0.18, 0.04)
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -pointer.y * 0.1 + scroll * 0.3, 0.04)
    g.current.position.y = Math.sin(clock.elapsedTime * 0.3) * 0.2 + scroll * 4
  })
  return (
    <group ref={g}>
      <SigilDisc size={26} position={[11, -3, -22]} opacity={0.14} speed={0.03} />
      <RuneRing radius={7} speed={0.05} seed={11} opacity={0.16} tilt={[0.5, 0, 0.3]} />
      <RuneRing radius={10} speed={-0.03} seed={21} color="#f0cf6a" opacity={0.1} tilt={[-0.4, 0, -0.2]} />
      <Embers count={700} radius={26} height={40} />
    </group>
  )
}

/** Fixed full-viewport background used on pages without their own 3D scene. */
export default function ArcaneBackground() {
  return (
    <Stage className="bg-stage" label="Decorative arcane background" interactive={false} bloom={0.9} camera={{ position: [0, 0, 16], fov: 55 }}>
      <Rig />
    </Stage>
  )
}

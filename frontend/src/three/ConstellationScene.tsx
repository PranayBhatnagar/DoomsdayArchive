import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Billboard, Image as DreiImage, OrbitControls, Text } from '@react-three/drei'
import * as THREE from 'three'
import type { Constellation } from '../lib/types'
import { Embers } from './Embers'
import { SigilDisc } from './Sigil'
import { FONT_UI } from './textures'

const AFFILIATION_HUES = ['#3dff9a', '#f0cf6a', '#4fd1ff', '#c38bff', '#ff8a4f', '#ff4f7b', '#7dffd8', '#ffd84f', '#9fb8ff']
export function affiliationColor(name: string, clusters: Constellation['clusters']) {
  if (name === 'None') return '#8aa39a'
  const i = clusters.findIndex((c) => c.name === name)
  return AFFILIATION_HUES[(i < 0 ? 0 : i) % AFFILIATION_HUES.length]
}

interface Props { data: Constellation; selected: string | null; onSelect: (slug: string) => void; filter: string | null }

function Star({ node, color, dim, selected, onSelect }: { node: Constellation['nodes'][number]; color: string; dim: boolean; selected: boolean; onSelect: (s: string) => void }) {
  const ref = useRef<THREE.Group>(null)
  const [hover, setHover] = useState(false)
  const size = 0.55 + Math.min(1, node.appearances / 9) * 0.55
  useFrame(() => {
    if (!ref.current) return
    const s = selected ? 1.9 : hover ? 1.45 : dim ? 0.6 : 1
    ref.current.scale.lerp(new THREE.Vector3(s, s, s), 0.12)
  })
  return (
    <group ref={ref} position={node.position}>
      <Billboard>
        <mesh
          onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
          onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(node.slug) }}
        >
          <circleGeometry args={[size * 0.62, 32]} />
          <meshBasicMaterial color={color} transparent opacity={dim ? 0.15 : selected || hover ? 1 : 0.55} toneMapped={false} />
        </mesh>
        {/* Each portrait streams in on its own, so the constellation draws immediately as coloured stars. */}
        {node.thumb && (
          <Suspense fallback={null}>
          <DreiImage
            url={node.thumb}
            scale={[size, size]}
            position={[0, 0, 0.01]}
            transparent
            opacity={dim ? 0.25 : 1}
            radius={0.5}
            onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
            onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
            onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(node.slug) }}
          />
          </Suspense>
        )}
        {(hover || selected) && (
          <Suspense fallback={null}>
          <Text font={FONT_UI} fontSize={0.32} position={[0, -size * 0.75 - 0.25, 0.02]} color="#e6efe9" anchorX="center" outlineWidth={0.02} outlineColor="#030605">
            {node.name}
          </Text>
          </Suspense>
        )}
      </Billboard>
    </group>
  )
}

function Links({ data, focus }: { data: Constellation; focus: string | null }) {
  const pos = useMemo(() => new Map(data.nodes.map((n) => [n.slug, n.position])), [data])
  const { all, lit } = useMemo(() => {
    const a: number[] = [], l: number[] = []
    for (const e of data.edges) {
      const p = pos.get(e.a), q = pos.get(e.b)
      if (!p || !q) continue
      const arr = focus && (e.a === focus || e.b === focus) ? l : a
      arr.push(...p, ...q)
    }
    const mk = (v: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g }
    return { all: mk(a), lit: mk(l) }
  }, [data, pos, focus])
  return (
    <>
      <lineSegments geometry={all}>
        <lineBasicMaterial color="#3dff9a" transparent opacity={focus ? 0.03 : 0.07} toneMapped={false} />
      </lineSegments>
      <lineSegments geometry={lit}>
        <lineBasicMaterial color="#f0cf6a" transparent opacity={0.9} toneMapped={false} />
      </lineSegments>
    </>
  )
}

function TouchScroll() {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    if (!matchMedia('(pointer: coarse)').matches) return
    const els = [gl.domElement, gl.domElement.parentElement].filter(Boolean) as HTMLElement[]
    const apply = () => els.forEach((el) => (el.style.touchAction = 'pan-y'))
    apply()
    const id = window.setTimeout(apply, 0) // OrbitControls sets touch-action:none when it connects
    return () => clearTimeout(id)
  }, [gl])
  return null
}

function FlyTo({ target }: { target: [number, number, number] | null }) {
  const { controls } = useThree() as unknown as { controls: { target: THREE.Vector3; update: () => void } | null }
  useFrame(() => {
    if (!controls || !target) return
    controls.target.lerp(new THREE.Vector3(...target), 0.06)
    controls.update()
  })
  return null
}

export function ConstellationScene({ data, selected, onSelect, filter }: Props) {
  const neighbours = useMemo(() => {
    if (!selected) return null
    const s = new Set([selected])
    data.edges.forEach((e) => { if (e.a === selected) s.add(e.b); if (e.b === selected) s.add(e.a) })
    return s
  }, [data, selected])
  const selPos = data.nodes.find((n) => n.slug === selected)?.position ?? null
  return (
    <>
      <ambientLight intensity={0.6} />
      <TouchScroll />
      <OrbitControls makeDefault enablePan={false} autoRotate={!selected} autoRotateSpeed={0.35} minDistance={8} maxDistance={60} enableDamping />
      <FlyTo target={selPos ?? [0, 0, 0]} />
      <Links data={data} focus={selected} />
      {data.nodes.map((n) => (
        <Star
          key={n.slug}
          node={n}
          color={affiliationColor(n.affiliation, data.clusters)}
          selected={n.slug === selected}
          dim={(filter != null && n.affiliation !== filter) || (neighbours != null && !neighbours.has(n.slug))}
          onSelect={onSelect}
        />
      ))}
      <Suspense fallback={null}>
      {data.clusters.map((c) => (
        <Billboard key={c.name} position={[c.position[0] * 1.32, c.position[1] * 1.32, c.position[2] * 1.32]}>
          <Text font={FONT_UI} fontSize={0.7} color={affiliationColor(c.name, data.clusters)} anchorX="center" fillOpacity={filter && filter !== c.name ? 0.12 : 0.55} letterSpacing={0.15}>
            {c.name.toUpperCase()}
          </Text>
        </Billboard>
      ))}
      </Suspense>
      <SigilDisc size={14} opacity={0.5} />
      <Embers count={600} radius={30} height={50} size={0.4} />
    </>
  )
}

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Billboard, Text, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Title } from '../lib/types'
import { phaseColor } from '../lib/format'
import { Embers } from './Embers'
import { RuneRing, SigilDisc } from './Sigil'
import { FONT_DISPLAY, FONT_UI } from './textures'

export const HELIX = { radius: 7.2, step: 1.05, turn: 0.42 } // y-distance and angle between consecutive monoliths

export function helixPoint(i: number, r = HELIX.radius) {
  const a = i * HELIX.turn
  return new THREE.Vector3(Math.cos(a) * r, -i * HELIX.step, Math.sin(a) * r)
}

interface HelixProps {
  titles: Title[]               // already in the active order
  watched: Set<string>
  progress: React.MutableRefObject<number> // 0..1 scroll progress, written by the page
  focusIndex: React.MutableRefObject<number>
  onFocusChange: (i: number) => void
  onOpen: (slug: string) => void
  incursion: number             // increments on every order switch → triggers the collapse burst
  order: 'story' | 'release'
}

const tmpV = new THREE.Vector3()

/** One poster monolith: gold-framed slab that flies to its slot when order changes. */
function Monolith({ title, index, watched, active, onOpen, map }: { title: Title; index: number; watched: boolean; active: boolean; onOpen: (s: string) => void; map: THREE.Texture }) {
  const ref = useRef<THREE.Group>(null)
  const glow = useRef<THREE.MeshBasicMaterial>(null)
  const [hover, setHover] = useState(false)
  const target = useMemo(() => helixPoint(index), [index])
  // Spawn high above the helix once; it then "falls" into its slot (entrance animation).
  const [spawn] = useState(() => helixPoint(index).add(new THREE.Vector3(0, 30, 0)))
  const color = phaseColor(title.phase)

  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    // Spring toward its (possibly new) slot — the "incursion" reshuffle.
    g.position.lerp(target, 1 - Math.pow(0.0025, dt))
    g.lookAt(g.position.x * 2, g.position.y, g.position.z * 2) // face away from the time axis
    const s = active || hover ? 1.18 : 1
    g.scale.lerp(tmpV.set(s, s, s), 0.12)
    if (glow.current) glow.current.opacity = THREE.MathUtils.lerp(glow.current.opacity, watched ? 0.95 : hover || active ? 0.7 : 0.18, 0.1)
  })

  return (
    <group ref={ref} position={spawn}>
      {/* backplate glow */}
      <mesh position={[0, 0, -0.03]}>
        <planeGeometry args={[1.86, 2.66]} />
        <meshBasicMaterial ref={glow} color={watched ? '#3dff9a' : color} transparent opacity={0.2} toneMapped={false} />
      </mesh>
      {/* gold frame */}
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[1.72, 2.52]} />
        <meshStandardMaterial color="#c9a227" metalness={1} roughness={0.25} emissive="#3a2a05" />
      </mesh>
      <mesh
        onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
        onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onOpen(title.slug) }}
      >
        <planeGeometry args={[1.6, 2.4]} />
        <meshStandardMaterial map={map} roughness={0.55} metalness={0.1} emissive="#ffffff" emissiveMap={map} emissiveIntensity={active || hover ? 0.55 : 0.28} toneMapped />
      </mesh>
      <Text font={FONT_UI} fontSize={0.16} position={[0, -1.5, 0]} color={watched ? '#3dff9a' : '#e6efe9'} anchorX="center" anchorY="top" maxWidth={1.9} textAlign="center">
        {`${String(index + 1).padStart(2, '0')} · ${title.title}`}
      </Text>
      {/* Release year is the headline; the in-story setting is secondary. */}
      <Text font={FONT_UI} fontSize={0.13} position={[0, 1.44, 0]} color={color} anchorX="center" letterSpacing={0.2}>
        {`PHASE ${title.phase} · ${title.releaseYear ?? '—'}`}
      </Text>
      <Text font={FONT_UI} fontSize={0.09} position={[0, 1.3, 0]} color="#7e9188" anchorX="center" anchorY="top" letterSpacing={0.18}>
        {`SET IN ${title.timelineDate.toUpperCase()}`}
      </Text>
    </group>
  )
}

function Spine({ count }: { count: number }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = -2; i < count + 2; i += 0.1) pts.push(helixPoint(i, HELIX.radius - 0.2))
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [count])
  const core = useMemo(() => new THREE.CylinderGeometry(0.05, 0.05, count * HELIX.step + 10, 8), [count])
  return (
    <group>
      <line>
        <primitive object={geo} attach="geometry" />
        <lineBasicMaterial color="#3dff9a" transparent opacity={0.45} toneMapped={false} />
      </line>
      <mesh geometry={core} position={[0, -(count * HELIX.step) / 2, 0]}>
        <meshBasicMaterial color="#3dff9a" toneMapped={false} />
      </mesh>
    </group>
  )
}

/**
 * Year markers on the central axis. Release order → real release years.
 * Story order → in-story years (captioned as such, since they differ from release years).
 */
function YearMarkers({ titles, order }: { titles: Title[]; order: 'story' | 'release' }) {
  const marks = useMemo(() => {
    // Only in release order: real release years rise monotonically down the axis. In story order
    // the per-poster "SET IN" line carries the in-story year, so the axis stays clean.
    if (order !== 'release') return []
    const out: { y: number; label: string; i: number }[] = []
    let last = ''
    titles.forEach((t, i) => {
      const y = String(t.releaseYear ?? '')
      const prev = out[out.length - 1]
      if (y && y !== last && (!prev || i - prev.i >= 2)) { out.push({ y: -i * HELIX.step, label: y, i }); last = y }
    })
    return out
  }, [titles, order])
  const caption = 'RELEASED IN INDIA'
  return (
    <group>
      {marks.map((m) => (
        <Billboard key={m.label + m.y} position={[0, m.y, 0]}>
          <Text font={FONT_UI} fontSize={0.13} position={[0, 0.42, 0]} color="#3dff9a" anchorX="center" letterSpacing={0.3} fillOpacity={0.8}>
            {caption}
          </Text>
          <Text font={FONT_DISPLAY} fontSize={m.label.length > 6 ? 0.34 : 0.55} color="#f0cf6a" anchorX="center" anchorY="middle" fillOpacity={0.9} outlineWidth={0.02} outlineColor="#030605" maxWidth={3} textAlign="center">
            {m.label}
          </Text>
        </Billboard>
      ))}
    </group>
  )
}

/** Camera rides down the helix with scroll; orbits so the focused monolith is always front-and-centre. */
function HelixCamera({ count, progress, focusIndex, onFocusChange, incursion }: { count: number; progress: HelixProps['progress']; focusIndex: HelixProps['focusIndex']; onFocusChange: (i: number) => void; incursion: number }) {
  const { camera, pointer, size } = useThree()
  const look = useRef(new THREE.Vector3())
  const shake = useRef(0)
  const heroShift = useRef(1)
  useEffect(() => { if (incursion) shake.current = 1 }, [incursion])
  useFrame((_, dt) => {
    const f = progress.current * (count - 1)
    const i = Math.round(f)
    if (i !== focusIndex.current) { focusIndex.current = i; onFocusChange(i) }
    const p = helixPoint(f)
    const out = p.clone().setY(0).normalize()
    const dist = 6.2
    const desired = new THREE.Vector3(p.x + out.x * dist + pointer.x * 0.8, p.y + 0.9 + pointer.y * 0.5, p.z + out.z * dist)
    if (shake.current > 0) {
      shake.current = Math.max(0, shake.current - dt * 1.4)
      desired.x += (Math.random() - 0.5) * shake.current * 0.8
      desired.y += (Math.random() - 0.5) * shake.current * 0.8
    }
    camera.position.lerp(desired, 1 - Math.pow(0.02, dt))
    look.current.lerp(new THREE.Vector3(p.x * 0.55, p.y, p.z * 0.55), 1 - Math.pow(0.02, dt))
    camera.lookAt(look.current)
    // While the hero copy is on screen, slide the projection so the helix sits in the right half.
    heroShift.current = THREE.MathUtils.lerp(heroShift.current, progress.current < 0.025 ? 1 : 0, 0.06)
    const cam = camera as THREE.PerspectiveCamera
    const wide = size.width > 900
    // Wide screens: helix slides right of the hero copy. Phones: it drops below it.
    const ox = wide ? -size.width * 0.24 * heroShift.current : 0
    const oy = wide ? 0 : -size.height * 0.34 * heroShift.current
    if (heroShift.current > 0.002) cam.setViewOffset(size.width, size.height, ox, oy, size.width, size.height)
    else if (cam.view?.enabled) cam.clearViewOffset()
  })
  return null
}

/** Shockwave ring that blasts outward on every incursion (order switch). */
function IncursionWave({ trigger, y }: { trigger: number; y: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.Mesh>(null)
  const t = useRef(1)
  useEffect(() => { if (trigger) t.current = 0 }, [trigger])
  useFrame((_, dt) => {
    if (!ref.current) return
    t.current = Math.min(1, t.current + dt * 0.9)
    const s = 1 + t.current * 26
    ref.current.scale.set(s, s, s)
    ref.current.position.y = y.current
    ;(ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - t.current) * 0.9
  })
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.95, 1, 96]} />
      <meshBasicMaterial color="#3dff9a" transparent opacity={0} side={THREE.DoubleSide} toneMapped={false} blending={THREE.AdditiveBlending} />
    </mesh>
  )
}

/** Poster slabs — suspends while textures stream in, without blanking the rest of the scene. */
function Monoliths({ titles, watched, focus, onOpen }: { titles: Title[]; watched: Set<string>; focus: number; onOpen: (s: string) => void }) {
  const urls = useMemo(() => titles.map((t) => t.poster ?? '/media/fallback-poster.svg'), [titles])
  // Load textures in a stable (slug-sorted) order so reordering never reloads them.
  const stable = useMemo(() => [...new Set(urls)].sort(), [urls])
  const maps = useTexture(stable)
  const byUrl = useMemo(() => {
    const m = new Map<string, THREE.Texture>()
    stable.forEach((u, i) => { const t = (maps as THREE.Texture[])[i]; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.set(u, t) })
    return m
  }, [stable, maps])
  return (
    <>
      {titles.map((t, i) => (
        <Monolith key={t.slug} title={t} index={i} watched={watched.has(t.slug)} active={i === focus} onOpen={onOpen} map={byUrl.get(t.poster ?? '/media/fallback-poster.svg')!} />
      ))}
    </>
  )
}

export function TimeHelix({ titles, watched, progress, focusIndex, onFocusChange, onOpen, incursion, order }: HelixProps) {
  const [focus, setFocus] = useState(0)
  const waveY = useRef(0)
  useFrame(() => { waveY.current = -focusIndex.current * HELIX.step })

  return (
    <>
      <ambientLight intensity={0.35} />
      <pointLight position={[0, 4, 0]} intensity={60} color="#3dff9a" distance={30} />
      <directionalLight position={[10, 10, 6]} intensity={1.2} color="#f0cf6a" />
      <HelixCamera count={titles.length} progress={progress} focusIndex={focusIndex} incursion={incursion} onFocusChange={(i) => { setFocus(i); onFocusChange(i) }} />
      <Spine count={titles.length} />
      <YearMarkers titles={titles} order={order} />
      <Suspense fallback={null}>
        <Monoliths titles={titles} watched={watched} focus={focus} onOpen={onOpen} />
      </Suspense>
      <IncursionWave trigger={incursion} y={waveY} />
      <group position={[0, -(titles.length * HELIX.step) / 2, 0]}>
        <Embers count={1100} radius={16} height={titles.length * HELIX.step + 20} size={0.5} />
      </group>
      <SigilDisc size={22} rotation={[-Math.PI / 2, 0, 0]} position={[0, 2.5, 0]} opacity={0.55} />
      <SigilDisc size={30} rotation={[-Math.PI / 2, 0, 0]} position={[0, -titles.length * HELIX.step - 3, 0]} opacity={0.5} speed={-0.04} />
      <group position={[0, 3.4, 0]}>
        <RuneRing radius={HELIX.radius + 2.2} height={0.4} seed={5} speed={0.08} opacity={0.35} />
      </group>
    </>
  )
}

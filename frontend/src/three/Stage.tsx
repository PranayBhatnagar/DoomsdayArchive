import { Suspense, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei'
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import * as THREE from 'three'
import { useState } from 'react'
import { IS_COMPACT } from './device'

interface StageProps {
  children: ReactNode
  camera?: { position?: [number, number, number]; fov?: number }
  bloom?: number
  className?: string
  label: string
  interactive?: boolean
}

/** Shared R3F canvas: tone-mapped, fogged, bloom + filmic post. Degrades effects if FPS drops. */
export function Stage({ children, camera, bloom = 1.1, className, label, interactive = true }: StageProps) {
  const [lowPower, setLowPower] = useState(false)
  return (
    <div className={className} role="img" aria-label={label} style={{ pointerEvents: interactive ? 'auto' : 'none' }}>
      <Canvas
        dpr={IS_COMPACT ? [1, 1.5] : [1, 1.75]}
        gl={{ antialias: false, powerPreference: 'high-performance', alpha: false, toneMapping: THREE.ACESFilmicToneMapping }}
        camera={{ position: camera?.position ?? [0, 0, 14], fov: camera?.fov ?? 50, near: 0.1, far: 400 }}
      >
        <color attach="background" args={['#030605']} />
        <fog attach="fog" args={['#030605', 18, 70]} />
        <PerformanceMonitor onDecline={() => setLowPower(true)} onIncline={() => setLowPower(false)} />
        <AdaptiveDpr pixelated={false} />
        <Suspense fallback={null}>{children}</Suspense>
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom intensity={lowPower ? bloom * 0.6 : bloom} luminanceThreshold={0.18} luminanceSmoothing={0.3} mipmapBlur />
          {/* Phones skip the purely cosmetic passes to save battery. */}
          {!IS_COMPACT ? <ChromaticAberration offset={new THREE.Vector2(0.0007, 0.0009)} radialModulation modulationOffset={0.4} blendFunction={BlendFunction.NORMAL} /> : <></>}
          {!IS_COMPACT ? <Noise opacity={0.05} premultiply blendFunction={BlendFunction.SCREEN} /> : <></>}
          <Vignette eskil={false} offset={0.2} darkness={0.85} />
        </EffectComposer>
      </Canvas>
    </div>
  )
}

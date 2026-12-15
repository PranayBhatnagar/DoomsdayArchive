import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { glowDotTexture, mulberry32 } from './textures'
import { IS_COMPACT } from './device'

const vert = /* glsl */ `
  uniform float uTime; uniform float uSize; uniform float uHeight;
  attribute float aSeed; attribute float aScale;
  varying float vAlpha; varying float vSeed;
  void main() {
    vec3 p = position;
    float t = uTime * (0.08 + aSeed * 0.12);
    p.y = mod(p.y + t * 6.0, uHeight) - uHeight * 0.5;            // rise forever
    p.x += sin(t * 2.0 + aSeed * 40.0) * 0.6;                      // drift
    p.z += cos(t * 1.7 + aSeed * 25.0) * 0.6;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aScale * (300.0 / -mv.z);
    float edge = 1.0 - abs(p.y / (uHeight * 0.5));
    vAlpha = smoothstep(0.0, 0.35, edge) * (0.55 + 0.45 * sin(uTime * 3.0 + aSeed * 60.0));
    vSeed = aSeed;
  }`
const frag = /* glsl */ `
  uniform sampler2D uMap; uniform vec3 uColorA; uniform vec3 uColorB;
  varying float vAlpha; varying float vSeed;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    vec3 col = mix(uColorA, uColorB, step(0.82, vSeed));          // ~18% gold sparks, rest emerald
    gl_FragColor = vec4(col * 1.6, tex.a * vAlpha);
  }`

/** Rising arcane embers — emerald with a few gold sparks. GPU-animated, one draw call. */
export function Embers({ count: requested = 900, radius = 22, height = 40, size = 0.55 }: { count?: number; radius?: number; height?: number; size?: number }) {
  const count = IS_COMPACT ? Math.round(requested * 0.45) : requested
  const mat = useRef<THREE.ShaderMaterial>(null)
  const geo = useMemo(() => {
    const rnd = mulberry32(99)
    const pos = new Float32Array(count * 3), seed = new Float32Array(count), scale = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * radius
      pos.set([Math.cos(a) * r, (rnd() - 0.5) * height, Math.sin(a) * r], i * 3)
      seed[i] = rnd(); scale[i] = 0.4 + rnd() * 1.2
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('aScale', new THREE.BufferAttribute(scale, 1))
    return g
  }, [count, radius, height])
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uSize: { value: size }, uHeight: { value: height }, uMap: { value: glowDotTexture() },
    uColorA: { value: new THREE.Color('#3dff9a') }, uColorB: { value: new THREE.Color('#f0cf6a') },
  }), [size, height])
  useFrame((_, dt) => { if (mat.current) mat.current.uniforms.uTime.value += dt })
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial ref={mat} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}

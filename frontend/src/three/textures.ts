import * as THREE from 'three'
import chakraFont from '@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff?url'
import cinzelFont from '@fontsource/cinzel/files/cinzel-latin-700-normal.woff?url'

export const FONT_UI = chakraFont
export const FONT_DISPLAY = cinzelFont

/** Deterministic PRNG so the runes look the same on every visit. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Draws one invented arcane glyph with straight strokes on a 3×4 grid. */
function drawGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rnd: () => number) {
  const pts: [number, number][] = []
  for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 3; gx++) pts.push([x + (gx / 2) * w, y + (gy / 3) * h])
  ctx.beginPath()
  ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h) // spine — every rune has one
  const strokes = 2 + Math.floor(rnd() * 3)
  for (let i = 0; i < strokes; i++) {
    const a = pts[Math.floor(rnd() * pts.length)], b = pts[Math.floor(rnd() * pts.length)]
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1])
  }
  ctx.stroke()
  if (rnd() > 0.6) { ctx.beginPath(); ctx.arc(x + w / 2, y + h * (0.3 + rnd() * 0.4), w * 0.16, 0, Math.PI * 2); ctx.stroke() }
}

const texCache = new Map<string, THREE.Texture>()

/** A horizontal strip of runes, meant to be wrapped around a ring (repeat-x). */
export function runeStripTexture(seed = 7, count = 48, color = '#3dff9a'): THREE.Texture {
  const key = `strip-${seed}-${count}-${color}`
  if (texCache.has(key)) return texCache.get(key)!
  const H = 128, W = count * 72
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const ctx = c.getContext('2d')!
  ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.shadowColor = color; ctx.shadowBlur = 10
  const rnd = mulberry32(seed)
  for (let i = 0; i < count; i++) drawGlyph(ctx, i * 72 + 18, 24, 36, 80, rnd)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  texCache.set(key, t)
  return t
}

/** Full circular sigil: rings, runes on a circle, a Latverian star. Used as an additive decal. */
export function sigilTexture(size = 1024, seed = 13): THREE.Texture {
  const key = `sigil-${size}-${seed}`
  if (texCache.has(key)) return texCache.get(key)!
  const c = document.createElement('canvas'); c.width = c.height = size
  const ctx = c.getContext('2d')!
  const r = size / 2, rnd = mulberry32(seed)
  ctx.translate(r, r)
  ctx.lineCap = 'round'
  const ring = (rad: number, w: number, col: string, dash?: number[]) => {
    ctx.beginPath(); ctx.setLineDash(dash ?? []); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([])
  }
  ctx.shadowBlur = 18; ctx.shadowColor = '#3dff9a'
  ring(r * 0.96, 6, '#3dff9a'); ring(r * 0.9, 2, '#3dff9a', [14, 10]); ring(r * 0.68, 4, '#f0cf6a'); ring(r * 0.62, 2, '#3dff9a', [4, 8]); ring(r * 0.3, 3, '#f0cf6a')
  // runes between 0.7 and 0.88
  ctx.strokeStyle = '#3dff9a'; ctx.lineWidth = 4
  const n = 36
  for (let i = 0; i < n; i++) {
    ctx.save(); ctx.rotate((i / n) * Math.PI * 2); drawGlyph(ctx, -14, -r * 0.875, 28, r * 0.15, rnd); ctx.restore()
  }
  // octagram star
  ctx.strokeStyle = '#f0cf6a'; ctx.lineWidth = 4; ctx.shadowColor = '#f0cf6a'
  for (const off of [0, Math.PI / 8]) {
    ctx.beginPath()
    for (let i = 0; i <= 8; i++) {
      const a = off + (i * 3 * Math.PI * 2) / 8
      const x = Math.cos(a) * r * 0.6, y = Math.sin(a) * r * 0.6
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
    }
    ctx.stroke()
  }
  // radial ticks
  ctx.strokeStyle = '#3dff9a'; ctx.lineWidth = 2
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2, l = i % 10 === 0 ? 0.05 : 0.02
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); ctx.lineTo(Math.cos(a) * r * (0.9 - l), Math.sin(a) * r * (0.9 - l)); ctx.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  texCache.set(key, t)
  return t
}

/** Soft round particle sprite. */
export function glowDotTexture(): THREE.Texture {
  const key = 'dot'
  if (texCache.has(key)) return texCache.get(key)!
  const c = document.createElement('canvas'); c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c)
  texCache.set(key, t)
  return t
}

import { useEffect, useRef } from 'react'
import { useArchive } from '../lib/store'

/**
 * War-room hum: a synthesized drone (no audio files). Two detuned saw oscillators through a
 * slowly sweeping low-pass, plus a sub sine and a faint shimmer. Starts muted; user opt-in only.
 */
export function WarRoomHum() {
  const on = useArchive((s) => s.sound)
  const ctxRef = useRef<{ ctx: AudioContext; master: GainNode } | null>(null)

  useEffect(() => {
    if (!on) {
      const c = ctxRef.current
      if (c) { c.master.gain.setTargetAtTime(0, c.ctx.currentTime, 0.3); setTimeout(() => c.ctx.suspend(), 900) }
      return
    }
    let c = ctxRef.current
    if (!c) {
      const ctx = new AudioContext()
      const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination)
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 320; filter.Q.value = 6; filter.connect(master)
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 180; lfo.connect(lfoGain).connect(filter.frequency); lfo.start()
      for (const [f, d] of [[55, -7], [55, 6], [82.4, 0]] as const) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d
        const g = ctx.createGain(); g.gain.value = 0.08; o.connect(g).connect(filter); o.start()
      }
      const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 27.5
      const sg = ctx.createGain(); sg.gain.value = 0.25; sub.connect(sg).connect(master); sub.start()
      const shimmer = ctx.createOscillator(); shimmer.type = 'triangle'; shimmer.frequency.value = 659.3
      const shg = ctx.createGain(); shg.gain.value = 0.004; shimmer.connect(shg).connect(master); shimmer.start()
      c = ctxRef.current = { ctx, master }
    }
    c.ctx.resume()
    c.master.gain.setTargetAtTime(0.32, c.ctx.currentTime, 0.8)
  }, [on])

  useEffect(() => () => { ctxRef.current?.ctx.close() }, [])
  return null
}

/** Short arcane "chime" when a title is marked watched — only when the hum is enabled. */
export function useChime() {
  return (up = true) => {
    if (!useArchive.getState().sound) return
    const ctx = new AudioContext()
    const notes = up ? [523.3, 659.3, 987.8] : [493.9, 392]
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0, ctx.currentTime + i * 0.07)
      g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + i * 0.07 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.07 + 0.9)
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.07); o.stop(ctx.currentTime + i * 0.07 + 1)
    })
    setTimeout(() => ctx.close(), 1500)
  }
}

/** Runic cursor trail: emerald glyph sparks that fade behind the pointer (canvas 2D, rAF). */
export function RuneCursor() {
  const enabled = useArchive((s) => s.runes)
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const coarse = matchMedia('(pointer: coarse)').matches
    if (!enabled || reduce || coarse) return
    document.body.classList.add('cursor-runes')
    const cv = ref.current!, ctx = cv.getContext('2d')!
    const glyphs = ['ᚠ', '✦', '⟡', '⌬', '⍟', '✧', '⊹', '᛭']
    let w = 0, h = 0
    const resize = () => { w = cv.width = innerWidth * devicePixelRatio; h = cv.height = innerHeight * devicePixelRatio; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px' }
    resize(); addEventListener('resize', resize)
    const parts: { x: number; y: number; vx: number; vy: number; life: number; g: string; gold: boolean }[] = []
    let last = 0
    const move = (e: PointerEvent) => {
      const now = performance.now()
      if (now - last < 28) return
      last = now
      parts.push({ x: e.clientX * devicePixelRatio, y: e.clientY * devicePixelRatio, vx: (Math.random() - 0.5) * 0.6, vy: -0.4 - Math.random() * 0.6, life: 1, g: glyphs[(Math.random() * glyphs.length) | 0], gold: Math.random() > 0.8 })
      if (parts.length > 60) parts.shift()
    }
    addEventListener('pointermove', move)
    let raf = 0
    const tick = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.font = `${14 * devicePixelRatio}px "Chakra Petch", serif`
      for (const p of parts) {
        p.x += p.vx * devicePixelRatio; p.y += p.vy * devicePixelRatio; p.life -= 0.022
        if (p.life <= 0) continue
        ctx.globalAlpha = p.life
        ctx.fillStyle = p.gold ? '#f0cf6a' : '#3dff9a'
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12
        ctx.fillText(p.g, p.x, p.y)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('resize', resize); document.body.classList.remove('cursor-runes'); ctx.clearRect(0, 0, w, h) }
  }, [enabled])
  return <canvas ref={ref} aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 300, pointerEvents: 'none' }} />
}

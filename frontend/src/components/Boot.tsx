import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const LINES = [
  'LATVERIAN ARCHIVE PROTOCOL 7 ……… ONLINE',
  'CALIBRATING CHRONO-ENGINE ……… 55 TITLES INDEXED',
  'SCANNING MULTIVERSE ……… 105 INDIVIDUALS CATALOGUED',
  'LOCATING INFINITY STONES ……… 6 / 6',
  'DOOMSDAY CLOCK ……… SYNCHRONISED',
  'WELCOME, SUBJECT. DOOM IS WATCHING.',
]

/** First-visit boot sequence (once per session). Skippable with any key or click. */
export function Boot() {
  const [show, setShow] = useState(() => !sessionStorage.getItem('ltv-booted') && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!show) return
    sessionStorage.setItem('ltv-booted', '1')
    const ids = LINES.map((_, i) => window.setTimeout(() => setN(i + 1), 260 * (i + 1)))
    const done = window.setTimeout(() => setShow(false), 260 * LINES.length + 900)
    const skip = () => setShow(false)
    addEventListener('keydown', skip); addEventListener('pointerdown', skip)
    return () => { ids.forEach(clearTimeout); clearTimeout(done); removeEventListener('keydown', skip); removeEventListener('pointerdown', skip) }
  }, [show])
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="boot" role="status" aria-live="polite" exit={{ opacity: 0, scale: 1.04, filter: 'blur(8px)' }} transition={{ duration: 0.7 }}>
          <div className="boot__sigil" aria-hidden />
          <div className="boot__log mono">
            {LINES.slice(0, n).map((l, i) => <motion.p key={l} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className={i === LINES.length - 1 ? 'arcane' : undefined}>{'> '}{l}</motion.p>)}
          </div>
          <p className="boot__skip faint mono">press any key to skip</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

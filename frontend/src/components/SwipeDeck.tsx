import { useCallback, useEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'framer-motion'
import type { Title } from '../lib/types'
import { useArchive } from '../lib/store'
import { mediaLabel, phaseColor } from '../lib/format'
import { Img } from './ui'

const THRESHOLD = 110      // px of drag that counts as a decision
const FLICK = 500          // px/s: a fast flick decides even if short…
const FLICK_MIN = 40       // …as long as it travelled at least this far

interface Props { titles: Title[]; onDone?: () => void; onReview?: () => void }

/** Tinder-style deck: swipe right = watched, left = not yet. Buttons + arrow keys do the same. */
export function SwipeDeck({ titles, onDone, onReview }: Props) {
  const watched = useArchive((s) => s.watched)
  const setMany = useArchive((s) => s.setMany)
  const [index, setIndex] = useState(0)
  const [history, setHistory] = useState<{ slug: string; was: boolean }[]>([])
  const [announce, setAnnounce] = useState('')
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-240, 240], [-16, 16])
  const yes = useTransform(x, [20, THRESHOLD], [0, 1])
  const no = useTransform(x, [-THRESHOLD, -20], [1, 0])
  const reduce = useReducedMotion()
  const busy = useRef(false)
  const deck = useRef<HTMLDivElement>(null)
  const trail = useRef<{ x: number; t: number }[]>([])

  const card = titles[index]
  const done = index >= titles.length
  const seen = watched.filter((s) => titles.some((t) => t.slug === s)).length

  const decide = useCallback(async (on: boolean) => {
    if (!card || busy.current) return
    busy.current = true
    const was = watched.includes(card.slug)
    setMany([card.slug], on)
    setHistory((h) => [...h, { slug: card.slug, was }])
    setAnnounce(`${card.title}: ${on ? 'watched' : 'not watched yet'}`)
    if ('vibrate' in navigator) navigator.vibrate?.(on ? 12 : [6, 30, 6])
    if (!reduce) await animate(x, on ? 520 : -520, { duration: 0.22, ease: 'easeIn' })
    x.set(0)
    setIndex((i) => i + 1)
    busy.current = false
  }, [card, watched, setMany, x, reduce])

  const back = useCallback(() => {
    const last = history[history.length - 1]
    if (!last || busy.current) return
    setMany([last.slug], last.was)        // restore exactly what it was before the swipe
    setHistory((h) => h.slice(0, -1))
    setIndex((i) => Math.max(0, i - 1))
    setAnnounce('Went back one card')
  }, [history, setMany])

  // Keyboard: ← not yet, → watched, Backspace undo (only while the deck has focus).
  useEffect(() => {
    const el = deck.current
    if (!el) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); void decide(true) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); void decide(false) }
      else if (e.key === 'Backspace') { e.preventDefault(); back() }
    }
    el.addEventListener('keydown', onKey)
    return () => el.removeEventListener('keydown', onKey)
  }, [decide, back])

  // Flick speed from raw input samples, using each sample's own timestamp. Frame-based drag updates
  // can merge a whole quick flick into one frame on slow devices (reading as zero speed), so we read
  // the browser's coalesced pointer events instead: they keep every touch position and when it happened.
  // The drag library captures the pointer once a drag starts, so listen on the window (capture phase)
  // from touch-down until release to see every move.
  const onPointerDown = (e: React.PointerEvent) => {
    const id = e.pointerId
    trail.current = [{ x: e.clientX, t: e.timeStamp }]
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return
      const raw = ev.getCoalescedEvents?.() ?? []
      const next = [...trail.current, ...(raw.length ? raw : [ev]).map((p) => ({ x: p.clientX, t: p.timeStamp }))]
      const newest = next[next.length - 1].t
      trail.current = next.filter((p) => newest - p.t <= 100)
    }
    const stop = () => { window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', stop, true); window.removeEventListener('pointercancel', stop, true) }
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', stop, true)
    window.addEventListener('pointercancel', stop, true)
  }
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const pts = trail.current
    trail.current = []
    const first = pts[0], last = pts[pts.length - 1]
    const mine = first && last && last.t > first.t ? ((last.x - first.x) / (last.t - first.t)) * 1000 : 0
    // Take whichever estimate is stronger in the drag's direction.
    const v = Math.abs(mine) > Math.abs(info.velocity.x) ? mine : info.velocity.x
    const dx = info.offset.x
    if (dx > THRESHOLD || (dx > FLICK_MIN && v > FLICK)) void decide(true)
    else if (dx < -THRESHOLD || (dx < -FLICK_MIN && v < -FLICK)) void decide(false)
    else animate(x, 0, { type: 'spring', stiffness: 500, damping: 30 })
  }

  if (done) {
    return (
      <div className="deck deck--done" role="status">
        <p className="eyebrow">All {titles.length} reviewed</p>
        <p className="display display--md gilded">{seen} witnessed</p>
        <p className="muted">Your ledger is saved. Doom has already begun his judgement below.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn btn--gold" onClick={onDone}>See my verdict ↓</button>
          <button className="btn" onClick={onReview}>Review as a grid</button>
          <button className="btn" onClick={() => { setIndex(0); setHistory([]) }}>Start over</button>
        </div>
      </div>
    )
  }

  const isOn = watched.includes(card.slug)
  return (
    <div className="deck" ref={deck} tabIndex={0} role="group" aria-roledescription="card deck"
      aria-label={`Card ${index + 1} of ${titles.length}: ${card.title}. Swipe right or press the right arrow if you have watched it, left if not. Backspace goes back.`}>
      <div className="deck__meter" aria-hidden>
        <span style={{ width: `${(100 * index) / titles.length}%` }} />
      </div>
      <p className="deck__count mono faint" aria-hidden>{index + 1} / {titles.length}</p>

      <div className="deck__stack">
        {/* the next two cards peek out behind */}
        {titles.slice(index + 1, index + 3).reverse().map((t, i, arr) => {
          const depth = arr.length - i
          return (
            <div key={t.slug} className="deck__card deck__card--behind" style={{ transform: `translateY(${depth * 10}px) scale(${1 - depth * 0.04})`, opacity: 1 - depth * 0.25 }} aria-hidden>
              <Img src={t.poster} alt="" />
            </div>
          )
        })}
        <motion.div
          key={card.slug}
          className="deck__card"
          style={{ x, rotate, ['--c' as string]: phaseColor(card.phase) }}
          drag="x"
          dragSnapToOrigin={false}
          dragElastic={0.9}
          dragConstraints={{ left: 0, right: 0 }}
          onPointerDown={onPointerDown}
          onDragEnd={onDragEnd}
          whileTap={{ cursor: 'grabbing' }}
          initial={reduce ? false : { scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.18 }}
        >
          <Img src={card.poster} alt="" draggable={false} />
          <motion.span className="deck__stamp deck__stamp--yes" style={{ opacity: yes }} aria-hidden>Watched</motion.span>
          <motion.span className="deck__stamp deck__stamp--no" style={{ opacity: no }} aria-hidden>Not yet</motion.span>
          <div className="deck__info">
            <span className={`deck__state ${isOn ? 'is-on' : ''}`}>{isOn ? '✓ In your ledger' : 'Not in your ledger'}</span>
            <h3 className="display display--sm">{card.title}</h3>
            <p className="mono">{mediaLabel(card.mediaType)} · Phase {card.phase} · {card.releaseYear ?? ''}</p>
          </div>
        </motion.div>
      </div>

      <div className="deck__controls">
        <button type="button" className="deck__btn deck__btn--no" onClick={() => void decide(false)} aria-label={`Not watched: ${card.title}`}>✕<small>Not yet</small></button>
        <button type="button" className="deck__btn deck__btn--back" onClick={back} disabled={!history.length} aria-label="Undo last card">↶<small>Back</small></button>
        <button type="button" className="deck__btn deck__btn--yes" onClick={() => void decide(true)} aria-label={`Watched: ${card.title}`}>✓<small>Watched</small></button>
      </div>
      <p className="deck__hint faint mono" aria-hidden>Swipe → watched · ← not yet{matchMedia('(pointer: fine)').matches ? ' · or use the arrow keys' : ''}</p>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  )
}

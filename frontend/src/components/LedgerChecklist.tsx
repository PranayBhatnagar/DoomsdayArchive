import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Title } from '../lib/types'
import { useArchive } from '../lib/store'
import { phaseColor } from '../lib/format'
import { SwipeDeck } from './SwipeDeck'
import { Img } from './ui'
import '../styles/ledger.css'

type Mode = 'grid' | 'swipe'
const prefersSwipe = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches

/** Step 1 of the verdict: mark every title watched / not watched, in bulk, by grid, or by swiping. */
export function LedgerChecklist({ titles, onFinished }: { titles: Title[]; onFinished: () => void }) {
  const watched = useArchive((s) => s.watched)
  const setMany = useArchive((s) => s.setMany)
  const setWatched = useArchive((s) => s.setWatched)
  const toggle = useArchive((s) => s.toggle)
  const [mode, setMode] = useState<Mode>(prefersSwipe() ? 'swipe' : 'grid')
  const [unwatchedOnly, setUnwatchedOnly] = useState(false)
  const [undo, setUndo] = useState<{ label: string; prev: string[] } | null>(null)
  const undoTimer = useRef<number | undefined>(undefined)

  const all = useMemo(() => titles.map((t) => t.slug), [titles])
  const ws = useMemo(() => new Set(watched), [watched])
  const count = all.filter((s) => ws.has(s)).length
  const phases = useMemo(() => {
    const m = new Map<number, Title[]>()
    titles.forEach((t) => m.set(t.phase, [...(m.get(t.phase) ?? []), t]))
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [titles])

  /** Bulk change with a 7-second Undo, so one mis-tap can never wipe a ledger. */
  const bulk = (slugs: string[], on: boolean, label: string) => {
    const prev = [...watched]
    setMany(slugs, on)
    window.clearTimeout(undoTimer.current)
    setUndo({ label, prev })
    undoTimer.current = window.setTimeout(() => setUndo(null), 7000)
  }
  useEffect(() => () => window.clearTimeout(undoTimer.current), [])

  return (
    <section className="ledger-pick" aria-labelledby="ledger-pick-h">
      <header className="ledger-pick__head">
        <div>
          <p className="eyebrow">Step 1 · Your ledger</p>
          <h2 id="ledger-pick-h" className="display display--md gilded">What have you witnessed?</h2>
          <p className="muted">Fastest way: <b>Select all</b>, then untick what you haven't seen. Or swipe through every title one by one.</p>
        </div>
        <div className="ledger-pick__score" aria-live="polite">
          <b>{count}</b><span>/ {all.length}</span>
          <div className="ledger-pick__bar" aria-hidden><span style={{ width: `${(100 * count) / all.length}%` }} /></div>
        </div>
      </header>

      <div className="ledger-pick__tools">
        <div className="segmented" role="group" aria-label="How to mark titles">
          <button aria-pressed={mode === 'grid'} onClick={() => setMode('grid')}>▦ Grid</button>
          <button aria-pressed={mode === 'swipe'} onClick={() => setMode('swipe')}>⇆ Swipe</button>
        </div>
        <button className="btn btn--sm btn--emerald" onClick={() => bulk(all, true, `All ${all.length} marked as watched`)} disabled={count === all.length}>✓ Select all</button>
        <button className="btn btn--sm" onClick={() => bulk(all, false, 'Ledger cleared')} disabled={count === 0}>✕ Clear all</button>
        {mode === 'grid' && <button className="btn btn--sm" aria-pressed={unwatchedOnly} onClick={() => setUnwatchedOnly(!unwatchedOnly)}>Not yet only</button>}
      </div>

      {mode === 'swipe' ? (
        <SwipeDeck titles={titles} onDone={onFinished} onReview={() => setMode('grid')} />
      ) : (
        <div className="ledger-pick__phases">
          {phases.map(([phase, list]) => {
            const slugs = list.map((t) => t.slug)
            const on = slugs.filter((s) => ws.has(s)).length
            const shown = unwatchedOnly ? list.filter((t) => !ws.has(t.slug)) : list
            if (!shown.length) return null
            return (
              <div key={phase} className="ledger-pick__phase" style={{ ['--c' as string]: phaseColor(phase) }}>
                <div className="ledger-pick__phase-head">
                  <h3 className="mono">Phase {phase} <span className="faint">· {on}/{list.length}</span></h3>
                  <button className="btn btn--sm" onClick={() => bulk(slugs, on < list.length, on < list.length ? `Phase ${phase} selected` : `Phase ${phase} cleared`)}>
                    {on < list.length ? 'Select phase' : 'Clear phase'}
                  </button>
                </div>
                <ul className="ledger-pick__grid list-reset">
                  {shown.map((t) => {
                    const checked = ws.has(t.slug)
                    return (
                      <li key={t.slug}>
                        <button type="button" role="checkbox" aria-checked={checked} className={`pick ${checked ? 'is-on' : ''}`} onClick={() => toggle(t.slug)}>
                          <span className="pick__poster"><Img src={t.poster} alt="" /></span>
                          <span className="pick__check" aria-hidden>{checked ? '✓' : ''}</span>
                          <span className="pick__title">{t.title}</span>
                          <span className="pick__meta mono">{t.releaseYear}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
          {unwatchedOnly && count === all.length && <p className="empty">Nothing left unwatched. Doom is… impressed.</p>}
          <div className="row" style={{ justifyContent: 'center', marginTop: 'var(--s-5)' }}>
            <button className="btn btn--gold" onClick={onFinished}>See my verdict ↓</button>
          </div>
        </div>
      )}

      <AnimatePresence>
        {undo && (
          <motion.div className="undo-bar" role="status" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>
            <span>{undo.label}</span>
            <button className="btn btn--sm" onClick={() => { setWatched(undo.prev); setUndo(null) }}>Undo</button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

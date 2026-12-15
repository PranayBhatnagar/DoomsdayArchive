import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../lib/api'
import type { SearchHit } from '../lib/types'
import './summon.css'

const KIND_LABEL: Record<SearchHit['kind'], string> = { title: 'Title', character: 'Character', guide: 'Guide', page: 'Section' }

/** ⌘K / Ctrl+K command palette ("Summon"). WAI-ARIA combobox + listbox pattern. */
export function Summon({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const nav = useNavigate()

  useEffect(() => { if (open) { setQ(''); setHits([]); setActive(0); setTimeout(() => input.current?.focus(), 30) } }, [open])
  useEffect(() => {
    if (!q.trim()) { setHits([]); return }
    const id = window.setTimeout(() => {
      api.get<SearchHit[]>(`/search?q=${encodeURIComponent(q.trim())}`).then((h) => { setHits(h); setActive(0) }).catch(() => setHits([]))
    }, 120)
    return () => clearTimeout(id)
  }, [q])

  const go = (h?: SearchHit) => { if (!h) return; onClose(); nav(h.href) }
  const suggestions = useMemo(() => ['Loki', 'Doom', 'Thanos', 'Endgame', 'Wakanda', 'Spider'], [])

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="summon" role="dialog" aria-modal="true" aria-label="Summon search" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div className="summon__box panel panel--glow" initial={{ y: -30, scale: 0.97, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: -20, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            <div className="summon__ring" aria-hidden />
            <label className="sr-only" htmlFor="summon-input">Search titles, characters, guides and sections</label>
            <input
              id="summon-input" ref={input} autoFocus className="summon__input" placeholder="Summon a title, hero, villain, guide…" value={q} autoComplete="off"
              role="combobox" aria-expanded={hits.length > 0} aria-controls="summon-list" aria-activedescendant={hits[active] ? `hit-${active}` : undefined}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') onClose()
                else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)) }
                else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
                else if (e.key === 'Enter') go(hits[active])
              }}
            />
            {hits.length > 0 ? (
              <ul id="summon-list" role="listbox" className="summon__list list-reset">
                {hits.map((h, i) => (
                  <li key={h.kind + h.slug} id={`hit-${i}`} role="option" aria-selected={i === active} className="summon__hit" onMouseEnter={() => setActive(i)} onClick={() => go(h)}>
                    <span className="summon__thumb">{h.image ? <img src={h.image} alt="" /> : <span aria-hidden>✦</span>}</span>
                    <span className="summon__text"><b>{h.label}</b>{h.sub && <small>{h.sub}</small>}</span>
                    <span className="chip">{KIND_LABEL[h.kind]}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="summon__empty">
                {q.trim() ? <p className="faint mono">No record in the archive for “{q}”.</p> : (
                  <>
                    <p className="eyebrow">Try</p>
                    <div className="row" style={{ marginTop: 'var(--s-2)' }}>{suggestions.map((s) => <button key={s} className="btn btn--sm" onClick={() => setQ(s)}>{s}</button>)}</div>
                  </>
                )}
              </div>
            )}
            <p className="summon__hint mono faint"><kbd className="kbd">↑↓</kbd> navigate · <kbd className="kbd">↵</kbd> open · <kbd className="kbd">esc</kbd> dismiss</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

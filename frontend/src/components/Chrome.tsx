import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useArchive } from '../lib/store'
import { pad2 } from '../lib/format'
import { useCountdown, useDoomTarget } from './useCountdown'
import './chrome.css'

const PRIMARY = [
  { to: '/', label: 'Helix', end: true },
  { to: '/characters', label: 'Constellation' },
  { to: '/guides', label: 'Guides' },
  { to: '/doom', label: 'Doom' },
]
export const MORE = [
  { to: '/verdict', label: "Doom's Verdict", hint: 'Your rank & decree' },
  { to: '/planner', label: 'Binge Planner', hint: 'When will you finish?' },
  { to: '/stones', label: 'Infinity Forge', hint: 'Six stones, every holder' },
  { to: '/events', label: 'Chronicle of Events', hint: 'The MCU in eras' },
  { to: '/theories', label: 'Fan Theories', hint: 'Open, true, ruled out' },
  { to: '/quiz', label: 'Character Quiz', hint: 'Which one are you?' },
  { to: '/comics', label: 'Comics Codex', hint: 'Reading orders' },
  { to: '/shop', label: 'Armoury Shop', hint: 'Comics, LEGO, figures' },
]

export function DoomsdayBar() {
  const target = useDoomTarget()
  const { d, h, m, s, done } = useCountdown(target)
  return (
    <Link to="/doom" className="doombar" aria-label={done ? 'Doomsday has arrived — open the Doom dossier' : `${d} days ${h} hours ${m} minutes until Doomsday — open the Doom dossier`}>
      <span className="doombar__label">
        <span className="doombar__long">{done ? 'DOOMSDAY IS HERE' : 'HE IS COMING'}</span>
        <span className="doombar__short" aria-hidden>{done ? 'DOOMSDAY' : 'DOOMSDAY IN'}</span>
      </span>
      {!done && (
        <span className="doombar__clock mono" aria-hidden>
          <b>{pad2(d)}</b>d<b>{pad2(h)}</b>h<b>{pad2(m)}</b>m<b>{pad2(s)}</b>s
        </span>
      )}
      <span className="doombar__cta">Enter the dossier →</span>
    </Link>
  )
}

function SyncDot() {
  const sync = useArchive((s) => s.sync)
  const label = { idle: 'Local only', syncing: 'Syncing…', synced: 'Synced to archive', offline: 'Offline — saved locally' }[sync]
  return <span className={`sync-dot sync-dot--${sync}`} title={label} aria-label={label} role="status" />
}

export function Nav({ onSummon }: { onSummon: () => void }) {
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const menu = useRef<HTMLDivElement>(null)
  const watched = useArchive((s) => s.watched.length)
  const sound = useArchive((s) => s.sound)
  const setSound = useArchive((s) => s.setSound)
  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menu.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])

  return (
    <header className="nav">
      <div className="nav__inner wrap--wide">
        <Link to="/" className="brand" aria-label="Doomsday Archive — home">
          <svg viewBox="0 0 40 40" aria-hidden className="brand__sigil"><circle cx="20" cy="20" r="17" /><circle cx="20" cy="20" r="11" strokeDasharray="3 2" /><path d="M20 6 L23 17 L34 20 L23 23 L20 34 L17 23 L6 20 L17 17Z" /></svg>
          <span className="brand__text"><span>DOOMSDAY</span><span>ARCHIVE</span></span>
        </Link>
        <nav aria-label="Primary" className="nav__links">
          {PRIMARY.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className="nav__link">{l.label}</NavLink>)}
          <div className="nav__more" ref={menu}>
            <button type="button" className="nav__link" aria-expanded={open} aria-haspopup="true" aria-controls="more-menu" onClick={() => setOpen((o) => !o)}>More ▾</button>
            <AnimatePresence>
              {open && (
                <motion.div id="more-menu" className="more-menu panel" initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                  <ul className="list-reset">
                    {MORE.map((m) => (
                      <li key={m.to}><NavLink to={m.to} className="more-menu__item"><span>{m.label}</span><small>{m.hint}</small></NavLink></li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>
        <div className="nav__tools">
          <button type="button" className="btn btn--sm summon-btn" onClick={onSummon} aria-label="Summon search (Control K)"><span aria-hidden>⌕</span> Summon <kbd className="kbd">⌘K</kbd></button>
          <button type="button" className="btn btn--sm" aria-pressed={sound} onClick={() => setSound(!sound)} aria-label={sound ? 'Mute war-room hum' : 'Play war-room hum'}>{sound ? '◉ Hum' : '○ Hum'}</button>
          <Link to="/verdict" className="tally" aria-label={`${watched} titles watched — see Doom's verdict`}><SyncDot /><b>{watched}</b><span>/55</span></Link>
        </div>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer__grid">
        <div>
          <p className="display display--sm gilded">Doomsday Archive</p>
          <p className="muted" style={{ maxWidth: '46ch', marginTop: 'var(--s-3)' }}>A fan-made Latverian war-room for the MCU: watch order, character dossiers, comics paths and Doom's judgement. Not affiliated with Marvel or Disney. All characters and imagery belong to their owners.</p>
        </div>
        <nav aria-label="Footer">
          <p className="eyebrow">Explore</p>
          <ul className="list-reset footer__links">
            {[...PRIMARY, ...MORE].map((l) => <li key={l.to}><Link to={l.to}>{l.label}</Link></li>)}
          </ul>
        </nav>
      </div>
      <div className="wrap footer__base mono faint">
        <span>Ⓛ LATVERIA · ARCHIVE PROTOCOL 7</span>
        <span>Press <kbd className="kbd">⌘K</kbd> to summon anything</span>
      </div>
    </footer>
  )
}

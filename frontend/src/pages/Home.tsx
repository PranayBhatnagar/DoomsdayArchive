import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useApi } from '../lib/api'
import type { Title } from '../lib/types'
import { useArchive } from '../lib/store'
import { mediaLabel, phaseColor, runtime } from '../lib/format'
import { Stage } from '../three/Stage'
import { TimeHelix } from '../three/TimeHelix'
import { Failure, Img, Loading, MediaChip, PhaseChip, Reveal, Stat, WatchToggle } from '../components/ui'
import { useChime } from '../components/Ambience'
import { DEFAULT_DOOMSDAY, useCountdown, useDoomTarget } from '../components/useCountdown'

type Filter = { type: 'ALL' | 'MOVIE' | 'SERIES' | 'SPECIAL'; saga: 'ALL' | string; unwatched: boolean }

export default function Home() {
  const order = useArchive((s) => s.order)
  const setOrder = useArchive((s) => s.setOrder)
  const story = useApi<Title[]>('/titles')
  const release = useApi<Title[]>('/titles?order=release')
  const titles = (order === 'release' ? release.data : story.data) ?? story.data
  const watchedList = useArchive((s) => s.watched)
  const watched = useMemo(() => new Set(watchedList), [watchedList])
  const nav = useNavigate()
  const chime = useChime()

  const ride = useRef<HTMLDivElement>(null)
  const progress = useRef(0)
  const focusIndex = useRef(0)
  const [focus, setFocus] = useState(0)
  const [incursion, setIncursion] = useState(0)

  useEffect(() => {
    const onScroll = () => {
      const el = ride.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const span = r.height - innerHeight
      progress.current = Math.min(1, Math.max(0, -r.top / Math.max(1, span)))
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [titles])

  const jumpTo = useCallback((i: number) => {
    const el = ride.current
    if (!el || !titles) return
    const span = el.offsetHeight - innerHeight
    const top = el.getBoundingClientRect().top + scrollY + (i / (titles.length - 1)) * span
    scrollTo({ top, behavior: 'smooth' })
  }, [titles])

  const switchOrder = (o: 'story' | 'release') => {
    if (o === order) return
    setOrder(o); setIncursion((n) => n + 1); chime(o === 'release')
  }

  if (story.error) return <Failure error={story.error} />
  if (!titles) return <Loading label="Calibrating the chrono-engine…" rows={4} />

  const current = titles[Math.min(focus, titles.length - 1)]
  const counts = { films: titles.filter((t) => t.mediaType === 'MOVIE').length, series: titles.filter((t) => t.mediaType === 'SERIES').length, specials: titles.filter((t) => t.mediaType === 'SPECIAL').length }

  return (
    <>
      <section ref={ride} className="helix-ride" style={{ height: `calc(${titles.length} * 34vh + 100vh)` }} aria-label="Time Helix — scroll to travel through the MCU timeline">
        <div className="helix-sticky">
          <Stage className="helix-stage" label={`3D helix of ${titles.length} MCU titles in ${order === 'story' ? 'story' : 'release'} order`} camera={{ position: [8, 4, 10], fov: 46 }} bloom={1.25}>
            <TimeHelix titles={titles} watched={watched} progress={progress} focusIndex={focusIndex} onFocusChange={setFocus} onOpen={(s) => nav(`/title/${s}`)} incursion={incursion} order={order} />
          </Stage>

          <div className="helix-hud wrap--wide">
            <motion.div className="helix-hero" style={{ opacity: focus < 2 ? 1 : 0, pointerEvents: focus < 2 ? 'auto' : 'none' }}>
              <p className="eyebrow">Latverian Chrono-Engine · {titles.length} titles</p>
              <h1 className="display display--xl"><span className="gilded">Doomsday</span><br /><span className="arcane">Archive</span></h1>
              <p className="lede">Every MCU film, series and special on one helix of time. Scroll to ride it. Mark what you've seen — Doom keeps the ledger.</p>
              <div className="row" style={{ marginTop: 'var(--s-4)' }}>
                <button className="btn btn--gold" onClick={() => jumpTo(Math.max(0, titles.findIndex((t) => !watched.has(t.slug))))}>{watched.size ? 'Resume the chronicle ↓' : 'Begin the chronicle ↓'}</button>
                <Link className="btn" to="/verdict">Doom's verdict on you</Link>
              </div>
            </motion.div>

            <div className="incursion panel panel--tight" role="group" aria-label="Order of the timeline">
              <p className="eyebrow">Reality order</p>
              <div className="segmented">
                <button aria-pressed={order === 'story'} onClick={() => switchOrder('story')}>Story</button>
                <button aria-pressed={order === 'release'} onClick={() => switchOrder('release')}>Release</button>
              </div>
              <p className="faint mono incursion__note">Switching triggers an incursion.</p>
            </div>

            <AnimatePresence mode="wait">
              {focus >= 1 && current && (
                <motion.aside key={current.slug} className="focus-card panel panel--glow" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.35 }} aria-live="polite">
                  <div className="focus-card__poster poster"><Img src={current.poster} alt={`${current.title} poster`} /></div>
                  <div className="focus-card__body">
                    <p className="eyebrow" style={{ color: phaseColor(current.phase) }}>{String(focus + 1).padStart(2, '0')} / {titles.length} · India release {current.releaseYear}</p>
                    <p className="mono faint" style={{ fontSize: '0.72rem', margin: 0 }}>Set in {current.timelineDate}</p>
                    <h2 className="display display--sm">{current.title}</h2>
                    <div className="row" style={{ gap: 6, margin: 'var(--s-2) 0' }}><PhaseChip phase={current.phase} /><MediaChip type={current.mediaType} /><span className="chip">{runtime(current.runtime)}</span>{current.rating ? <span className="chip chip--gold">★ {current.rating.toFixed(1)}</span> : null}</div>
                    <p className="muted focus-card__text">{current.overview}</p>
                    <div className="row">
                      <WatchToggle slug={current.slug} title={current.title} />
                      <Link className="btn btn--sm btn--emerald" to={`/title/${current.slug}`}>Open dossier →</Link>
                    </div>
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>

            <nav className="scrubber" aria-label="Jump to a title">
              {titles.map((t, i) => (
                <button key={t.slug} className="scrubber__tick" style={{ ['--c' as string]: watched.has(t.slug) ? 'var(--emerald)' : phaseColor(t.phase) }} data-active={i === focus} data-watched={watched.has(t.slug)} onClick={() => jumpTo(i)} aria-label={`${i + 1}. ${t.title}${watched.has(t.slug) ? ' (watched)' : ''}`} title={t.title} />
              ))}
            </nav>
          </div>
        </div>
      </section>

      <section className="wrap section" aria-labelledby="ledger-h">
        <Reveal>
          <p className="eyebrow">The Ledger</p>
          <h2 id="ledger-h" className="display display--lg gilded">Every title, in {order} order</h2>
        </Reveal>
        <div className="stat-row" style={{ margin: 'var(--s-5) 0' }}>
          <Stat num={counts.films} label="Films" /><Stat num={counts.series} label="Series" /><Stat num={counts.specials} label="Specials" />
          <Stat num={<span className="arcane">{watched.size}</span>} label="Watched" />
          <Stat num={`${Math.round((100 * watched.size) / titles.length)}%`} label="Of the chronicle" />
        </div>
        <Ledger titles={titles} />
      </section>

      <DoomTeaser />
    </>
  )
}

function Ledger({ titles }: { titles: Title[] }) {
  const [f, setF] = useState<Filter>({ type: 'ALL', saga: 'ALL', unwatched: false })
  const watched = useArchive((s) => s.watched)
  const sagas = useMemo(() => [...new Set(titles.map((t) => t.saga))], [titles])
  const list = titles.filter((t) => (f.type === 'ALL' || t.mediaType === f.type) && (f.saga === 'ALL' || t.saga === f.saga) && (!f.unwatched || !watched.includes(t.slug)))
  return (
    <>
      <div className="ledger-filters row" role="group" aria-label="Filter titles">
        <div className="segmented">
          {(['ALL', 'MOVIE', 'SERIES', 'SPECIAL'] as const).map((t) => <button key={t} aria-pressed={f.type === t} onClick={() => setF({ ...f, type: t })}>{t === 'ALL' ? 'All' : mediaLabel(t)}</button>)}
        </div>
        <div className="segmented">
          {['ALL', ...sagas].map((s) => <button key={s} aria-pressed={f.saga === s} onClick={() => setF({ ...f, saga: s })}>{s === 'ALL' ? 'Both sagas' : s.replace(' Saga', '')}</button>)}
        </div>
        <button className="btn btn--sm" aria-pressed={f.unwatched} onClick={() => setF({ ...f, unwatched: !f.unwatched })}>Unwatched only</button>
        <span className="faint mono" role="status">{list.length} shown</span>
      </div>
      {list.length === 0 ? <p className="empty">Nothing left here. Doom is… mildly impressed.</p> : (
        <ol className="ledger list-reset">
          {list.map((t, i) => (
            <Reveal key={t.slug} delay={Math.min(i, 6) * 0.03}>
              <li className="ledger__row" style={{ ['--c' as string]: phaseColor(t.phase) }}>
                <span className="ledger__num mono">{String(titles.indexOf(t) + 1).padStart(2, '0')}</span>
                <WatchToggle slug={t.slug} title={t.title} size={36} />
                <Link to={`/title/${t.slug}`} className="ledger__poster poster"><Img src={t.poster} alt="" /></Link>
                <div className="ledger__body">
                  <Link to={`/title/${t.slug}`} className="ledger__title">{t.title}</Link>
                  <p className="faint ledger__over">{t.overview}</p>
                </div>
                <div className="ledger__meta">
                  <PhaseChip phase={t.phase} />
                  <span className="chip">{mediaLabel(t.mediaType)}</span>
                  <span className="chip chip--gold" title={t.releaseDate ? `India release ${t.releaseDate}` : undefined}>{t.releaseYear}</span>
                  <span className="mono faint" title="In-story setting">set {t.timelineDate}</span>
                  <span className="mono faint">{runtime(t.runtime)}</span>
                </div>
              </li>
            </Reveal>
          ))}
        </ol>
      )}
    </>
  )
}

function DoomTeaser() {
  const target = useDoomTarget()
  const { d, h, m, s, done } = useCountdown(target || Date.parse(DEFAULT_DOOMSDAY))
  return (
    <section className="wrap section">
      <Reveal>
        <Link to="/doom" className="doom-teaser panel panel--glow">
          <div>
            <p className="eyebrow">Classified · Latverian intelligence</p>
            <h2 className="display display--lg"><span className="gilded">He is</span> <span className="arcane">coming</span></h2>
            <p className="lede">Powers, comics backstory, what the trailers show, and the theories that might come true. Enter the dossier.</p>
          </div>
          <div className="doom-teaser__clock mono" aria-label={done ? 'Doomsday is here' : `${d} days, ${h} hours, ${m} minutes, ${s} seconds remaining`}>
            {done ? <span className="arcane">NOW</span> : [[d, 'days'], [h, 'hrs'], [m, 'min'], [s, 'sec']].map(([v, l]) => <span key={l as string}><b>{String(v).padStart(2, '0')}</b><small>{l}</small></span>)}
          </div>
        </Link>
      </Reveal>
    </section>
  )
}

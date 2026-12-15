import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useApi } from '../lib/api'
import type { TitleDetail } from '../lib/types'
import { fmtDate, mediaLabel, phaseColor, runtime } from '../lib/format'
import { useIsWatched } from '../lib/store'
import { Failure, Img, Loading, PhaseChip, Reveal, WatchToggle } from '../components/ui'

type WithFacts = TitleDetail & { facts?: Record<string, string> | null; releaseDate?: string | null }

export default function TitlePage() {
  const { slug = '' } = useParams()
  const { data: t, error, loading } = useApi<WithFacts>(`/titles/${slug}`)
  const watched = useIsWatched(slug)
  useEffect(() => { if (t) document.title = `${t.title} — Doomsday Archive` }, [t])
  if (error) return <Failure error={error} />
  if (loading || !t) return <Loading label="Retrieving dossier…" />
  const c = phaseColor(t.phase)

  return (
    <article className="dossier" style={{ ['--c' as string]: c }}>
      <div className="dossier__backdrop" aria-hidden><Img src={t.poster} alt="" /></div>
      <div className="wrap dossier__grid">
        <motion.div className="dossier__poster" initial={{ opacity: 0, rotateY: -25, x: -40 }} animate={{ opacity: 1, rotateY: 0, x: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
          <div className="poster poster--framed"><Img src={t.poster} alt={`${t.title} poster`} /></div>
          <div className={`dossier__stamp ${watched ? 'is-on' : ''}`} aria-hidden>{watched ? 'WITNESSED' : 'UNSEEN'}</div>
        </motion.div>

        <div>
          <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Helix</Link><span aria-hidden>⟩</span><span aria-current="page">#{String(t.order).padStart(2, '0')}</span></nav>
          <p className="eyebrow" style={{ color: c, marginTop: 'var(--s-4)' }}>Chronicle entry {t.order} of 55 · {(t as { releaseRegion?: string }).releaseRegion === 'IN' ? 'Released in India' : 'Released'} {t.releaseDate ? fmtDate(t.releaseDate, { day: 'numeric', month: 'long', year: 'numeric' }) : t.releaseYear} · Set in {t.timelineDate}</p>
          <motion.h1 className="display display--lg gilded" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>{t.title}</motion.h1>
          <div className="row" style={{ margin: 'var(--s-4) 0', gap: 8 }}>
            <PhaseChip phase={t.phase} /><span className="chip">{mediaLabel(t.mediaType)}</span><span className="chip">{t.saga}</span>
            <span className="chip">{runtime(t.runtime)}</span>{t.releaseYear && <span className="chip">Released {t.releaseYear}</span>}{t.rating ? <span className="chip chip--gold">★ {t.rating.toFixed(1)}</span> : null}
          </div>
          <p className="lede">{t.overview}</p>
          <div className="row" style={{ marginTop: 'var(--s-5)' }}>
            <WatchToggle slug={t.slug} title={t.title} size={46} />
            <span className="mono muted">{watched ? 'Logged in the ledger' : 'Mark as watched'}</span>
            {t.watch.map((w) => <a key={w.url} className="btn btn--gold" href={w.url} target="_blank" rel="noreferrer">{w.label} ↗</a>)}
          </div>

          {t.facts && (
            <dl className="facts panel panel--tight">
              {Object.entries(t.facts).map(([k, v]) => <div key={k}><dt className="eyebrow">{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
        </div>
      </div>

      <div className="wrap dossier__cols">
        <div className="prose">
          {t.story?.length > 0 && <Reveal><h2>Story</h2>{t.story.map((p, i) => <p key={i}>{p}</p>)}</Reveal>}
          {t.whenItTakesPlace?.length > 0 && <Reveal><h2>When does it take place?</h2>{t.whenItTakesPlace.map((p, i) => <p key={i}>{p}</p>)}</Reveal>}
          {t.creditScenes?.length > 0 && (
            <Reveal>
              <h2>Credit scenes</h2>
              <ol className="credits list-reset">
                {t.creditScenes.map((s, i) => (
                  <li key={i} className="credits__item">
                    <span className="credits__n mono">{s.label || (t.creditScenes.length > 1 ? (i === 0 ? 'Mid-credits' : 'Post-credits') : 'Credit scene')}</span>
                    <details><summary>Reveal (spoiler)</summary><p>{s.text}</p></details>
                  </li>
                ))}
              </ol>
            </Reveal>
          )}
        </div>
        <aside>
          {t.cast?.length > 0 && (
            <Reveal>
              <p className="eyebrow">Main characters</p>
              <ul className="cast list-reset">
                {t.cast.map((c) => (
                  <li key={c.slug}><Link to={`/characters/${c.slug}`} className="cast__item"><span className="avatar"><Img src={c.thumb || c.portrait} alt="" /></span><span><b>{c.name}</b><small className="faint">{c.realName || c.affiliation}</small></span></Link></li>
                ))}
              </ul>
            </Reveal>
          )}
          {t.guides?.length > 0 && (
            <Reveal>
              <p className="eyebrow" style={{ marginTop: 'var(--s-6)' }}>Appears in guides</p>
              <div className="row" style={{ marginTop: 'var(--s-2)' }}>{t.guides.map((g) => <Link key={g.slug} className="btn btn--sm" to={`/guides/${g.slug}`}>{g.title}</Link>)}</div>
            </Reveal>
          )}
        </aside>
      </div>

      <nav className="wrap pager" aria-label="Adjacent titles">
        {t.prev ? <Link className="pager__link panel panel--tight" to={`/title/${t.prev.slug}`}><small className="eyebrow">← Previous in time</small><b>{t.prev.title}</b></Link> : <span />}
        {t.next ? <Link className="pager__link panel panel--tight pager__link--next" to={`/title/${t.next.slug}`}><small className="eyebrow">Next in time →</small><b>{t.next.title}</b></Link> : <span />}
      </nav>
    </article>
  )
}

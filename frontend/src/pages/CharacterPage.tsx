import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useApi } from '../lib/api'
import type { CharacterDetail } from '../lib/types'
import { useArchive } from '../lib/store'
import { mediaLabel } from '../lib/format'
import { Failure, Img, Loading, PhaseChip, Reveal, WatchToggle } from '../components/ui'

type C = CharacterDetail & { facts?: Record<string, string>; statusText?: string; storyIntro?: string; appearanceNotes?: { slug: string; note: string }[] }

export default function CharacterPage() {
  const { slug = '' } = useParams()
  const { data: c, error, loading } = useApi<C>(`/characters/${slug}`)
  const watched = useArchive((s) => s.watched)
  useEffect(() => { if (c) document.title = `${c.name} — Doomsday Archive` }, [c])
  if (error) return <Failure error={error} />
  if (loading || !c) return <Loading label="Opening the dossier…" />
  const seen = c.appearanceTitles.filter((t) => watched.includes(t.slug)).length
  const notes = new Map((c.appearanceNotes ?? []).map((n) => [n.slug, n.note]))
  const fallen = c.status === 'DECEASED'

  return (
    <article className="wrap">
      <div className="char-hero">
        <motion.div className="char-hero__portrait" initial={{ opacity: 0, scale: 0.92, filter: 'brightness(3) blur(10px)' }} animate={{ opacity: 1, scale: 1, filter: 'brightness(1) blur(0px)' }} transition={{ duration: 1 }}>
          <div className="portrait"><Img src={c.portrait} alt={`${c.name} portrait`} /></div>
          <span className={`char-hero__status ${fallen ? 'is-fallen' : ''}`}>{c.statusText || (fallen ? 'Fallen' : 'Alive')}</span>
        </motion.div>
        <div>
          <nav className="crumbs" aria-label="Breadcrumb"><Link to="/characters">Constellation</Link><span aria-hidden>⟩</span><span aria-current="page">{c.name}</span></nav>
          <p className="eyebrow" style={{ marginTop: 'var(--s-4)' }}>{c.affiliation !== 'None' ? c.affiliation : 'Unaligned'} · dossier</p>
          <h1 className="display display--lg gilded">{c.name}</h1>
          {c.realName && <p className="mono arcane" style={{ letterSpacing: '0.2em' }}>{c.realName.toUpperCase()}</p>}
          <p className="lede" style={{ marginTop: 'var(--s-4)' }}>{c.bio}</p>
          <div className="power-grid">
            {c.powers.map((p, i) => (
              <motion.div key={p} className="power" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.08 }}>
                <span className="power__glyph" aria-hidden>{['⟡', '⌬', '✦', '⍟', '✧', '⊹'][i % 6]}</span>{p}
              </motion.div>
            ))}
          </div>
          {c.facts && <dl className="facts panel panel--tight">{Object.entries(c.facts).map(([k, v]) => <div key={k}><dt className="eyebrow">{k}</dt><dd>{v}</dd></div>)}</dl>}
        </div>
      </div>

      <div className="dossier__cols">
        <div className="prose">
          <Reveal><h2>Story</h2>{(c.story?.length ? c.story : [c.storyIntro ?? '']).map((p, i) => <p key={i}>{p}</p>)}</Reveal>
          <Reveal>
            <h2>{c.name}'s path through time</h2>
            <p className="mono faint">You have witnessed {seen} of {c.appearanceTitles.length}.</p>
            <ol className="path list-reset">
              {c.appearanceTitles.map((t, i) => (
                <li key={t.slug} className="path__item" data-seen={watched.includes(t.slug)}>
                  <span className="path__node" aria-hidden>{i + 1}</span>
                  <Link to={`/title/${t.slug}`} className="path__poster poster"><Img src={t.poster} alt="" /></Link>
                  <div>
                    <Link to={`/title/${t.slug}`}><b>{t.title}</b></Link>
                    <div className="row" style={{ gap: 6, margin: '4px 0' }}><PhaseChip phase={t.phase} /><span className="chip">{mediaLabel(t.mediaType)}</span><span className="mono faint">{t.timelineDate}</span></div>
                    <p className="faint" style={{ fontSize: '0.9rem' }}>{notes.get(t.slug) || t.overview}</p>
                  </div>
                  <WatchToggle slug={t.slug} title={t.title} size={34} />
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
        <aside>
          {c.allies?.length > 0 && (
            <Reveal>
              <p className="eyebrow">Appears with</p>
              <ul className="cast list-reset">
                {c.allies.map((a) => <li key={a.slug}><Link className="cast__item" to={`/characters/${a.slug}`}><span className="avatar"><Img src={a.thumb || a.portrait} alt="" /></span><b>{a.name}</b></Link></li>)}
              </ul>
            </Reveal>
          )}
        </aside>
      </div>
    </article>
  )
}

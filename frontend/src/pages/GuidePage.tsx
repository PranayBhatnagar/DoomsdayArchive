import { Link, useParams } from 'react-router-dom'
import { useApi } from '../lib/api'
import type { GuideDetail } from '../lib/types'
import { useArchive } from '../lib/store'
import { mediaLabel, runtime } from '../lib/format'
import { Failure, Img, Loading, PageHead, PhaseChip, Reveal, WatchToggle } from '../components/ui'

type D = GuideDetail & { heading?: string; summary?: string; itemNotes?: { slug: string; line?: string; note?: string }[]; parts?: { name: string; items: string[] }[]; extraLinks?: { label: string; href: string }[] }

export default function GuidePage() {
  const { slug = '' } = useParams()
  const { data: g, error } = useApi<D>(`/guides/${slug}`)
  const watched = useArchive((s) => s.watched)
  const setMany = useArchive((s) => s.setMany)
  if (error) return <Failure error={error} />
  if (!g) return <Loading />
  const notes = new Map((g.itemNotes ?? []).map((n) => [n.slug, n]))
  const done = g.items.filter((s) => watched.includes(s)).length
  const all = done === g.items.length
  const parts = g.parts?.length ? g.parts : [{ name: 'Watch in this order', items: g.items }]
  const titleBy = new Map(g.titles.map((t) => [t.slug, t]))
  let n = 0

  return (
    <>
      <PageHead eyebrow={g.summary ?? 'Watch guide'} title={g.heading ?? g.title} lede={g.description} crumbs={[{ label: 'Guides', to: '/guides' }, { label: g.title }]}>
        <div className="row" style={{ marginTop: 'var(--s-4)' }}>
          <div className="guide-progress"><span style={{ width: `${(100 * done) / g.items.length}%` }} /></div>
          <span className="mono">{done}/{g.items.length}</span>
          <button className="btn btn--sm" onClick={() => setMany(g.items, !all)}>{all ? 'Unmark all' : 'Mark all watched'}</button>
        </div>
      </PageHead>
      <div className="wrap prose">{g.intro?.map((p, i) => <p key={i}>{p}</p>)}</div>
      <div className="wrap">
        {parts.map((part) => (
          <section key={part.name} className="section" style={{ paddingTop: 'var(--s-5)' }}>
            <h2 className="display display--sm gilded">{part.name}</h2>
            <ol className="path list-reset" style={{ marginTop: 'var(--s-4)' }}>
              {part.items.map((s) => {
                const t = titleBy.get(s); if (!t) return null
                n += 1
                const note = notes.get(s)
                return (
                  <Reveal key={s}>
                    <li className="path__item" data-seen={watched.includes(s)}>
                      <span className="path__node" aria-hidden>{n}</span>
                      <Link to={`/title/${s}`} className="path__poster poster"><Img src={t.poster} alt="" /></Link>
                      <div>
                        <Link to={`/title/${s}`}><b>{t.title}</b></Link>
                        <div className="row" style={{ gap: 6, margin: '4px 0' }}><PhaseChip phase={t.phase} /><span className="chip">{mediaLabel(t.mediaType)}</span><span className="mono faint">{note?.line ?? t.timelineDate} · {runtime(t.runtime)}</span></div>
                        <p className="faint" style={{ fontSize: '0.92rem' }}>{note?.note ?? t.overview}</p>
                      </div>
                      <WatchToggle slug={s} title={t.title} size={36} />
                    </li>
                  </Reveal>
                )
              })}
            </ol>
          </section>
        ))}
        {g.extraNotes?.length > 0 && <div className="panel panel--tight">{g.extraNotes.map((x, i) => <p key={i} className="muted">{x}</p>)}{g.extraLinks?.map((l) => <Link key={l.href} className="btn btn--sm" to={l.href.replace('/doctor-doom', '/doom')}>{l.label}</Link>)}</div>}
      </div>
    </>
  )
}

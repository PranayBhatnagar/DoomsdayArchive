import { Link } from 'react-router-dom'
import { useApi } from '../lib/api'
import type { Guides as G } from '../lib/types'
import { useArchive } from '../lib/store'
import { Failure, Loading, PageHead, Reveal } from '../components/ui'

type Data = G & { heading?: string; intro?: string; groups: { name: string; guides: string[]; otherLinks?: { title: string; meta?: string; description: string; href: string }[] }[]; guides: (G['guides'][number] & { summary?: string; heading?: string })[] }

export default function Guides() {
  const { data, error } = useApi<Data>('/guides')
  const watched = useArchive((s) => s.watched)
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  const bySlug = new Map(data.guides.map((g) => [g.slug, g]))
  return (
    <>
      <PageHead eyebrow="Paths through time" title="Watch Guides" lede={data.intro} />
      <div className="wrap">
        {data.groups.map((grp, gi) => (
          <section key={grp.name} className="section" aria-labelledby={`grp-${gi}`}>
            <Reveal><h2 id={`grp-${gi}`} className="display display--md gilded">{grp.name}</h2></Reveal>
            <ul className="grid grid--3 list-reset" style={{ marginTop: 'var(--s-5)' }}>
              {grp.otherLinks?.map((o) => (
                <li key={o.href}><Link to={o.href} className="guide-card panel"><p className="eyebrow">{o.meta}</p><h3 className="display display--sm">{o.title}</h3><p className="muted">{o.description}</p></Link></li>
              ))}
              {grp.guides.map((s, i) => {
                const g = bySlug.get(s)
                if (!g) return null
                const done = g.items.filter((x) => watched.includes(x)).length
                const pct = Math.round((100 * done) / Math.max(1, g.items.length))
                return (
                  <Reveal key={s} delay={i * 0.05}>
                    <li>
                      <Link to={`/guides/${s}`} className="guide-card panel">
                        <div className="guide-card__ring" style={{ ['--p' as string]: `${pct}%` }} aria-label={`${pct}% complete`}><span>{pct}%</span></div>
                        <p className="eyebrow">{g.summary ?? `${g.items.length} titles`}</p>
                        <h3 className="display display--sm">{g.title}</h3>
                        <p className="muted">{g.description}</p>
                        <p className="mono faint">{done} / {g.items.length} witnessed</p>
                      </Link>
                    </li>
                  </Reveal>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

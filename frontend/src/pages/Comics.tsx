import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../lib/api'
import { Failure, Loading, PageHead, Reveal, Stat } from '../components/ui'

interface Comic { slug: string; title: string; overview: string; year: number; type: string; searchQuery: string; marvelUrl: string; relatedMcuSlug?: string }
interface Order { slug: string; name: string; description: string; accent: string; comics: Comic[] }

export default function Comics() {
  const { data, error } = useApi<Order[] | { orders: Order[] }>('/comics')
  const [q, setQ] = useState('')
  const orders = useMemo(() => (Array.isArray(data) ? data : data?.orders ?? []), [data])
  const ql = q.trim().toLowerCase()
  const filtered = orders.map((o) => ({ ...o, comics: o.comics.filter((c) => !ql || `${c.title} ${c.overview} ${o.name}`.toLowerCase().includes(ql)) })).filter((o) => o.comics.length)
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  const total = orders.reduce((n, o) => n + o.comics.length, 0)
  return (
    <>
      <PageHead eyebrow="Latverian library" title="Comics Codex" lede="Curated reading orders that pair with the timeline. Nothing is hosted here — every link opens Marvel.com, Marvel Unlimited, or a store." />
      <div className="wrap">
        <div className="stat-row"><Stat num={orders.length} label="Reading orders" /><Stat num={total} label="Curated picks" /></div>
        <label className="field" style={{ margin: 'var(--s-5) 0' }}>Search the codex<input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Civil War, Galactus, Kang…" /></label>
        {filtered.length === 0 && <p className="empty">No comics match your search.</p>}
        {filtered.map((o) => (
          <section key={o.slug} className="section codex" style={{ ['--c' as string]: o.accent }} aria-labelledby={`o-${o.slug}`}>
            <Reveal><p className="eyebrow">{o.comics.length} picks</p><h2 id={`o-${o.slug}`} className="display display--md gilded">{o.name}</h2><p className="lede">{o.description}</p></Reveal>
            <ol className="codex__list list-reset">
              {o.comics.map((c, i) => (
                <Reveal key={c.slug} delay={(i % 4) * 0.04}>
                  <li className="codex__item panel panel--tight">
                    <div className="codex__spine" aria-hidden><span>{c.year}</span></div>
                    <div>
                      <span className="chip">{c.type.replace('_', ' ')}</span>
                      <h3 className="display display--sm" style={{ marginTop: 6 }}>{c.title}</h3>
                      <p className="muted">{c.overview}</p>
                      <div className="row">
                        <a className="btn btn--sm btn--gold" href={c.marvelUrl} target="_blank" rel="noreferrer">Read on Marvel ↗</a>
                        <a className="btn btn--sm" href="https://www.marvel.com/unlimited" target="_blank" rel="noreferrer">Unlimited ↗</a>
                        <a className="btn btn--sm" href={`https://www.amazon.com/s?k=${encodeURIComponent(c.searchQuery + ' Marvel comic')}`} target="_blank" rel="noreferrer">Print ↗</a>
                        {c.relatedMcuSlug && <Link className="btn btn--sm" to={`/title/${c.relatedMcuSlug}`}>Related MCU title →</Link>}
                      </div>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ol>
          </section>
        ))}
        <p className="mono faint">Disclaimer: comics are copyrighted by Marvel. Subscribe to Marvel Unlimited or buy from official retailers.</p>
      </div>
    </>
  )
}

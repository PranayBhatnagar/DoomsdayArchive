import { useDeferredValue, useMemo, useState } from 'react'
import { useApi } from '../lib/api'
import { Failure, Loading, PageHead, Reveal } from '../components/ui'

interface Item { title: string; note: string; query: string; category: string; categoryName: string; type: string; typeName: string; hero: string | null; heroes: string[]; url: string }
interface Data { title: string; intro: string; disclosure: string; filters: { types: { id: string; name: string }[]; categories: { id: string; name: string; accent: string; count: number }[]; heroes: { id: string; name: string }[]; searchPlaceholder: string }; items: Item[] }
const PAGE = 36

export default function Shop() {
  const { data, error } = useApi<Data>('/shop')
  const [type, setType] = useState('')
  const [hero, setHero] = useState('')
  const [q, setQ] = useState('')
  const [n, setN] = useState(PAGE)
  const dq = useDeferredValue(q.trim().toLowerCase())
  const items = useMemo(() => (data?.items ?? []).filter((i) => (!type || i.type === type) && (!hero || i.heroes.includes(hero)) && (!dq || `${i.title} ${i.note} ${i.hero ?? ''}`.toLowerCase().includes(dq))), [data, type, hero, dq])
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  const accent = new Map(data.filters.categories.map((c) => [c.id, c.accent]))

  return (
    <>
      <PageHead eyebrow="Latverian armoury" title="The Armoury" lede={data.intro} />
      <div className="wrap">
        <div className="shop-filters panel panel--tight">
          <label className="field" style={{ flex: '2 1 280px' }}>Search<input className="input" type="search" value={q} onChange={(e) => { setQ(e.target.value); setN(PAGE) }} placeholder={data.filters.searchPlaceholder} /></label>
          <label className="field" style={{ flex: '1 1 180px' }}>Type<select className="input" value={type} onChange={(e) => { setType(e.target.value); setN(PAGE) }}><option value="">Everything</option>{data.filters.types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label className="field" style={{ flex: '1 1 180px' }}>Hero<select className="input" value={hero} onChange={(e) => { setHero(e.target.value); setN(PAGE) }}><option value="">Any hero</option>{data.filters.heroes.map((h) => <option key={h.id} value={h.name}>{h.name}</option>)}</select></label>
        </div>
        <p className="mono faint" role="status" style={{ margin: 'var(--s-4) 0' }}>{items.length} items · {data.disclosure}</p>
        {items.length === 0 ? <p className="empty">The armoury holds nothing of that description.</p> : (
          <ul className="grid grid--3 list-reset">
            {items.slice(0, n).map((it, i) => (
              <Reveal key={it.title + i} delay={(i % 6) * 0.03}>
                <li className="shop-item panel panel--tight" style={{ ['--c' as string]: accent.get(it.category) ?? 'var(--emerald)' }}>
                  <p className="eyebrow">{it.categoryName}</p>
                  <h3 className="shop-item__title">{it.title}</h3>
                  <p className="muted">{it.note}</p>
                  <div className="row" style={{ marginTop: 'auto' }}>{it.hero && <span className="chip">{it.hero}</span>}<a className="btn btn--sm btn--gold" href={it.url} target="_blank" rel="noreferrer">Search store ↗</a></div>
                </li>
              </Reveal>
            ))}
          </ul>
        )}
        {n < items.length && <div style={{ textAlign: 'center', marginTop: 'var(--s-6)' }}><button className="btn" onClick={() => setN(n + PAGE)}>Reveal {Math.min(PAGE, items.length - n)} more</button></div>}
      </div>
    </>
  )
}

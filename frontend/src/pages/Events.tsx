import { Link } from 'react-router-dom'
import { useApi } from '../lib/api'
import type { Title } from '../lib/types'
import { Failure, Img, Loading, PageHead, Reveal } from '../components/ui'

interface Ev { id: string; when: string; title: string; paragraphs: string[]; whyItMatters?: string[]; watch?: string[]; mainCharacters?: string[]; image?: string | null }
interface Data { heading: string; intro: string; spoilerNote?: string; eras: { name: string; intro?: string | null; colors?: { background: string } | null; events: Ev[] }[]; howTheDatesWork: string[] }

export default function Events() {
  const { data, error } = useApi<Data>('/events')
  const titles = useApi<Title[]>('/titles')
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  const tb = new Map((titles.data ?? []).map((t) => [t.slug, t]))
  let n = 0
  return (
    <>
      <PageHead eyebrow="Chronicle of the multiverse" title={data.heading} lede={data.intro}>
        {data.spoilerNote && <p className="mono faint">⚠ {data.spoilerNote}</p>}
        <nav className="row" aria-label="Eras" style={{ marginTop: 'var(--s-4)' }}>{data.eras.map((e, i) => <a key={e.name} className="btn btn--sm" href={`#era-${i}`}>{e.name}</a>)}</nav>
      </PageHead>
      <div className="wrap chronicle">
        {data.eras.map((era, ei) => (
          <section key={era.name} id={`era-${ei}`} className="era" style={{ ['--c' as string]: era.colors?.background ?? 'var(--emerald)' }} aria-labelledby={`era-${ei}-h`}>
            <Reveal>
              <p className="eyebrow">Era {['I', 'II', 'III', 'IV', 'V', 'VI'][ei]}</p>
              <h2 id={`era-${ei}-h`} className="display display--md gilded">{era.name}</h2>
              {era.intro && <p className="lede">{era.intro}</p>}
            </Reveal>
            <ol className="list-reset era__events">
              {era.events.map((ev) => {
                n += 1
                return (
                  <Reveal key={ev.id}>
                    <li className="event">
                      <div className="event__rail" aria-hidden><span>{n}</span></div>
                      <article className="event__body panel panel--tight">
                        <p className="eyebrow">{ev.when}</p>
                        <h3 className="display display--sm">{ev.title}</h3>
                        <div className="event__grid">
                          <div>
                            {ev.paragraphs.map((p, i) => <p key={i} className="muted">{p}</p>)}
                            {ev.whyItMatters?.length ? <div className="event__why"><b className="mono">WHY IT MATTERS</b>{ev.whyItMatters.map((p, i) => <p key={i}>{p}</p>)}</div> : null}
                          </div>
                          {ev.image && <div className="event__img"><Img src={ev.image} alt="" /></div>}
                        </div>
                        {ev.watch?.length ? (
                          <div className="row" style={{ marginTop: 'var(--s-3)' }}>
                            <span className="mono faint">WATCH ▸</span>
                            {ev.watch.map((s) => <Link key={s} className="chip" to={`/title/${s}`}>{tb.get(s)?.title ?? s}</Link>)}
                          </div>
                        ) : null}
                      </article>
                    </li>
                  </Reveal>
                )
              })}
            </ol>
          </section>
        ))}
        <section className="section prose"><h2>How the dates work</h2>{data.howTheDatesWork.map((p, i) => <p key={i}>{p}</p>)}</section>
      </div>
    </>
  )
}

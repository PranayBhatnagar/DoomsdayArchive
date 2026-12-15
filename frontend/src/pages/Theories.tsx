import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useApi } from '../lib/api'
import { Failure, Img, Loading, PageHead, Reveal } from '../components/ui'

interface Th { id: string; title: string; paragraphs: string[]; titles?: string[]; image?: string | null }
interface Data { heading: string; intro: string; spoilerNote?: string; sections: { id: string; name: string; intro: string[]; theories: Th[]; colors?: { background: string } | null }[]; submit: { heading: string; text: string; buttonLabel: string }; submitted: { id: number; name: string | null; title: string; body: string; created: number }[] }

const STAMP: Record<string, string> = { doomsday: 'PROPHECY', 'still-open': 'UNRESOLVED', 'came-true': 'CONFIRMED', 'ruled-out': 'DEBUNKED', 'from-readers': 'SUBMITTED' }

export default function Theories() {
  const { data, error } = useApi<Data>('/theories')
  const [form, setForm] = useState({ name: '', title: '', body: '', website: '' })
  const [sent, setSent] = useState<string | null>(null)
  const [fail, setFail] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const opened = useRef(Date.now())
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  const submitted = data.submitted

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setFail(null); setBusy(true)
    try {
      const r = await api.post<{ id: number | null; message: string }>('/theories', { name: form.name || null, title: form.title, body: form.body, website: form.website || null, elapsedMs: Date.now() - opened.current })
      setSent(r.message); setForm({ name: '', title: '', body: '', website: '' }); opened.current = Date.now()
    } catch (err) { setFail((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <>
      <PageHead eyebrow="Intercepted transmissions" title={data.heading} lede={data.intro}>{data.spoilerNote && <p className="mono faint">⚠ {data.spoilerNote}</p>}</PageHead>
      <div className="wrap">
        <nav className="row" aria-label="Theory sections">{data.sections.map((s) => <a key={s.id} href={`#${s.id}`} className="btn btn--sm">{s.name} · {s.id === 'from-readers' ? submitted.length : s.theories.length}</a>)}</nav>
        {data.sections.map((sec) => {
          const list: Th[] = sec.id === 'from-readers' ? submitted.map((s) => ({ id: `r${s.id}`, title: s.title, paragraphs: [s.body, s.name ? `— ${s.name}` : '— anonymous'] })) : sec.theories
          return (
            <section key={sec.id} id={sec.id} className="section" aria-labelledby={`${sec.id}-h`}>
              <Reveal><h2 id={`${sec.id}-h`} className="display display--md gilded">{sec.name}</h2>{sec.id !== 'from-readers' && sec.intro.map((p, i) => <p key={i} className="lede">{p}</p>)}</Reveal>
              {list.length === 0 ? <p className="empty">Nothing here yet. Yours could be the first.</p> : (
                <ul className="grid grid--2 list-reset" style={{ marginTop: 'var(--s-4)' }}>
                  {list.map((t, i) => (
                    <Reveal key={t.id} delay={(i % 4) * 0.05}>
                      <li className="theory panel">
                        <span className={`theory__stamp theory__stamp--${sec.id}`}>{STAMP[sec.id] ?? sec.name}</span>
                        <div className="theory__grid">
                          <div>
                            <h3 className="display display--sm">{t.title}</h3>
                            {t.paragraphs.map((p, j) => <p key={j} className="muted">{p}</p>)}
                            {t.titles?.length ? <div className="row">{t.titles.map((s) => <Link key={s} className="chip" to={`/title/${s}`}>{s.replace(/-/g, ' ')}</Link>)}</div> : null}
                          </div>
                          {t.image && <div className="theory__img poster"><Img src={t.image} alt="" /></div>}
                        </div>
                      </li>
                    </Reveal>
                  ))}
                </ul>
              )}
            </section>
          )
        })}

        <section className="section" aria-labelledby="submit-h">
          <form className="panel panel--glow stack theory-form" onSubmit={submit}>
            <h2 id="submit-h" className="display display--md gilded">{data.submit.heading}</h2>
            <p className="muted">{data.submit.text}</p>
            <label className="field">Name to show (optional)<input className="input" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="field">Theory title<input className="input" required minLength={4} maxLength={140} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <label className="field">Your evidence<textarea className="input" required minLength={20} maxLength={2000} rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
            {/* Honeypot: invisible to people and screen readers; bots that fill every field get silently dropped. */}
            <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
              <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>
            </div>
            <p className="mono faint" style={{ fontSize: '0.75rem' }}>Every theory is reviewed before it appears. Links are limited to one.</p>
            {fail && <p role="alert" style={{ color: 'var(--danger)' }}>{fail}</p>}
            {sent && <p role="status" className="arcane">{sent}</p>}
            <button className="btn btn--gold" type="submit" disabled={busy}>{busy ? 'Transmitting…' : data.submit.buttonLabel}</button>
          </form>
        </section>
      </div>
    </>
  )
}

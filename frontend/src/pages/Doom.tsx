import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useApi } from '../lib/api'
import type { TitleBrief } from '../lib/types'
import { pad2 } from '../lib/format'
import { Stage } from '../three/Stage'
import { DoomClock } from '../three/DoomClock'
import { useCountdown, useDoomTarget } from '../components/useCountdown'
import { Failure, Img, Loading, Reveal, WatchToggle } from '../components/ui'

interface Section { id: string; heading: string; intro?: string | null; paragraphs: string[]; bullets: string[]; images?: string[]; subsections?: { heading: string; id?: string; paragraphs: string[]; bullets: string[] }[] }
interface DoomData { heading: string; heroLines: string[]; heroImage?: string; releasedLabel?: string; sections: Section[]; faq: { q: string; a: string }[]; relatedTitleData: TitleBrief[]; nav?: { label: string; href: string }[] }

const cleanBullet = (b: string) => b.replace(/^\d+\s+/, '').replace(/^(Comics only so far|Hinted on screen|Seen on screen)\s+\d+\.\s*/, (_, tag) => `[${tag}] `)

export default function Doom() {
  const { data, error } = useApi<DoomData>('/doom')
  const target = useDoomTarget()
  const { d, h, m, s, done } = useCountdown(target)
  if (error) return <Failure error={error} />
  if (!data) return <Loading label="Breaking the seal…" />

  return (
    <>
      <section className="doom-hero" aria-label="Doomsday countdown">
        <Stage className="doom-stage" label="Arcane Doomsday clock: nested rune rings around a dark crystal core" camera={{ position: [0, 0.5, 11], fov: 45 }} bloom={1.0}>
          <DoomClock target={target} />
        </Stage>
        <div className="doom-hero__overlay wrap">
          <motion.p className="eyebrow" initial={{ opacity: 0, letterSpacing: '1em' }} animate={{ opacity: 1, letterSpacing: '0.28em' }} transition={{ duration: 1.4 }}>Victor von Doom · Monarch of Latveria</motion.p>
          <motion.h1 className="display display--xl" initial={{ opacity: 0, scale: 1.2, filter: 'blur(20px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}>
            <span className="gilded">{done ? 'He is' : data.heading.split(' ').slice(0, 2).join(' ')}</span> <span className="arcane">{done ? 'here' : data.heading.split(' ').slice(2).join(' ') || 'coming'}</span>
          </motion.h1>
          <div className="megaclock mono" role="timer" aria-live="off" aria-label={done ? data.releasedLabel : `${d} days ${h} hours ${m} minutes ${s} seconds until Avengers: Doomsday`}>
            {done ? <span className="arcane">{data.releasedLabel ?? 'In cinemas now'}</span> : ([[d, 'Days'], [h, 'Hours'], [m, 'Minutes'], [s, 'Seconds']] as const).map(([v, l]) => (
              <div key={l} className="megaclock__cell"><motion.b key={v} initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{pad2(v)}</motion.b><small>{l}</small></div>
            ))}
          </div>
          {data.heroLines.map((l, i) => <p key={i} className="lede" style={{ marginInline: 'auto' }}>{l}</p>)}
          <nav className="row doom-nav" aria-label="Dossier sections">
            {data.sections.map((s) => <a key={s.id} className="btn btn--sm" href={`#${s.id}`}>{s.heading}</a>)}
          </nav>
        </div>
      </section>

      <div className="wrap doom-body">
        {data.sections.map((s, i) => (
          <Reveal key={s.id}>
            <section id={s.id} className="doom-sec" aria-labelledby={`${s.id}-h`}>
              <div className="doom-sec__num mono" aria-hidden>{pad2(i + 1)}</div>
              <div className="prose">
                <h2 id={`${s.id}-h`}>{s.heading}</h2>
                {s.intro && <p className="lede">{s.intro}</p>}
                {s.paragraphs.map((p, j) => <p key={j}>{p}</p>)}
                {s.bullets.length > 0 && <ul className="doom-bullets list-reset">{s.bullets.map((b, j) => <li key={j}>{cleanBullet(b)}</li>)}</ul>}
                {s.subsections?.map((sub, j) => (
                  <div key={j} className="doom-sub panel panel--tight">
                    <h3 className="display display--sm">{sub.heading}</h3>
                    {sub.paragraphs.map((p, k) => <p key={k}>{p}</p>)}
                    {sub.bullets?.length > 0 && <ul className="doom-bullets list-reset">{sub.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul>}
                  </div>
                ))}
              </div>
              {s.images?.[0] && <div className="doom-sec__img"><Img src={s.images[0]} alt="" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} /></div>}
            </section>
          </Reveal>
        ))}

        {data.relatedTitleData.length > 0 && (
          <Reveal>
            <section className="section" aria-labelledby="prep-h">
              <p className="eyebrow">Mandatory preparation</p>
              <h2 id="prep-h" className="display display--md gilded">Before you meet him</h2>
              <ul className="grid grid--4 list-reset" style={{ marginTop: 'var(--s-5)' }}>
                {data.relatedTitleData.map((t) => (
                  <li key={t.slug} className="tile prep-tile">
                    <Link to={`/title/${t.slug}`} className="poster"><Img src={t.poster} alt={t.title} /></Link>
                    <div className="row tile__body" style={{ justifyContent: 'space-between' }}><Link to={`/title/${t.slug}`}><b>{t.title}</b></Link><WatchToggle slug={t.slug} title={t.title} size={34} /></div>
                  </li>
                ))}
              </ul>
            </section>
          </Reveal>
        )}

        <section className="section" aria-labelledby="faq-h">
          <p className="eyebrow">Interrogation transcript</p>
          <h2 id="faq-h" className="display display--md gilded">Questions Doom permits</h2>
          <div className="faq">
            {data.faq.map((f) => <details key={f.q} className="faq__item panel panel--tight"><summary>{f.q}</summary><p className="muted">{f.a}</p></details>)}
          </div>
          <div className="row" style={{ marginTop: 'var(--s-6)' }}><Link className="btn btn--gold" to="/verdict">Am I ready? Receive Doom's verdict →</Link><Link className="btn" to="/theories">Doomsday theories</Link></div>
        </section>
      </div>
    </>
  )
}

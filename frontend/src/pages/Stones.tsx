import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useApi } from '../lib/api'
import { Stage } from '../three/Stage'
import { StoneForge, stoneColor } from '../three/StoneForge'
import { Failure, Img, Loading, Reveal } from '../components/ui'

interface Holder { who: string; character?: string | null; when?: string; text?: string; film?: string | null }
interface Stone { id: string; name: string; color?: string; does: string; hiddenIn: string; holders: Holder[]; firstSeen?: string; nowAt?: string; endgameCopy?: string; image?: string }
interface Data { heading: string; intro: string; spoilerNote?: string; thanosOrder: { position: number; stone: string }[]; stones: Stone[]; whereNowHeading?: string; whereNow: string[]; outsideMainTimelineHeading?: string; outsideMainTimeline?: { title: string; text: string }[] }

export default function Stones() {
  const { data, error } = useApi<Data>('/stones')
  const [sel, setSel] = useState<number | null>(null)
  const [ritual, setRitual] = useState<number | null>(null)
  // "Thanos's hunt" — replays the order he took them, one stone every 1.6s.
  useEffect(() => {
    if (ritual == null || !data) return
    if (ritual >= data.thanosOrder.length) { setRitual(null); return }
    const idx = data.stones.findIndex((s) => s.name === data.thanosOrder[ritual].stone)
    setSel(idx)
    const id = setTimeout(() => setRitual(ritual + 1), 1600)
    return () => clearTimeout(id)
  }, [ritual, data])
  if (error) return <Failure error={error} />
  if (!data) return <Loading label="Igniting the forge…" />
  const s = sel != null ? data.stones[sel] : null

  return (
    <>
      <section className="forge" aria-label="Infinity Forge">
        <Stage className="forge-stage" label="Six Infinity Stones orbiting a golden forge ring; select one to inspect" camera={{ position: [0, 3.5, 10], fov: 48 }} bloom={1.4}>
          <StoneForge stones={data.stones} selected={sel} onSelect={(i) => { setRitual(null); setSel(sel === i ? null : i) }} />
        </Stage>
        <div className="forge__overlay wrap--wide">
          <div className="forge__title">
            <p className="eyebrow">The six singularities</p>
            <h1 className="display display--lg gilded">Infinity Forge</h1>
            <p className="lede">{data.intro}</p>
            <div className="row">
              <button className="btn btn--gold" onClick={() => setRitual(0)} disabled={ritual != null}>{ritual != null ? `Hunting… ${ritual + 1}/6` : "Replay Thanos's hunt"}</button>
              {sel != null && <button className="btn" onClick={() => setSel(null)}>Release stone</button>}
            </div>
            <ol className="row list-reset forge__picker" aria-label="Select a stone">
              {data.stones.map((st, i) => <li key={st.id}><button className="chip" aria-pressed={sel === i} style={{ color: stoneColor(st.name, st.color) }} onClick={() => setSel(i)}>◆ {st.name.replace(' Stone', '')}</button></li>)}
            </ol>
          </div>
          <AnimatePresence mode="wait">
            {s && (
              <motion.aside key={s.id} className="forge__card panel panel--glow" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} style={{ ['--c' as string]: stoneColor(s.name, s.color) }} aria-live="polite">
                <p className="eyebrow" style={{ color: 'var(--c)' }}>Hidden in · {s.hiddenIn}</p>
                <h2 className="display display--md" style={{ color: 'var(--c)', textShadow: '0 0 30px var(--c)' }}>{s.name}</h2>
                <p className="muted">{s.does}</p>
                {s.nowAt && <p className="mono"><span className="faint">NOW · </span>{s.nowAt}</p>}
              </motion.aside>
            )}
          </AnimatePresence>
        </div>
      </section>

      <div className="wrap">
        {data.spoilerNote && <p className="mono faint" style={{ marginTop: 'var(--s-5)' }}>⚠ {data.spoilerNote}</p>}
        <section className="section">
          <Reveal><h2 className="display display--md gilded">The order Thanos took them</h2></Reveal>
          <ol className="thanos-order list-reset">
            {data.thanosOrder.map((o) => <li key={o.position} style={{ ['--c' as string]: stoneColor(o.stone) }}><b className="mono">{o.position}</b><span>{o.stone}</span></li>)}
          </ol>
        </section>
        {data.stones.map((st) => (
          <Reveal key={st.id}>
            <section id={st.id} className="stone-sec" style={{ ['--c' as string]: stoneColor(st.name, st.color) }} aria-labelledby={`${st.id}-h`}>
              <div className="stone-sec__head">
                {st.image && <Img src={st.image} alt="" className="stone-sec__icon" />}
                <div><h2 id={`${st.id}-h`} className="display display--md">{st.name}</h2><p className="muted">{st.does}</p></div>
              </div>
              <ol className="holders list-reset">
                {st.holders.map((h, i) => (
                  <li key={i} className="holders__item">
                    <span className="holders__when mono">{h.when}</span>
                    <div>
                      <b>{h.character ? <Link to={`/characters/${h.character}`}>{h.who}</Link> : h.who}</b>
                      {h.text && <p className="faint">{h.text}</p>}
                      {h.film && <Link className="mono" to={`/title/${h.film}`} style={{ fontSize: '0.8rem' }}>▸ watch {h.film.replace(/-/g, ' ')}</Link>}
                    </div>
                  </li>
                ))}
              </ol>
              {st.nowAt && <p className="mono"><span className="faint">WHERE NOW · </span>{st.nowAt}</p>}
            </section>
          </Reveal>
        ))}
        <section className="section prose">
          <h2>{data.whereNowHeading}</h2>
          {data.whereNow.map((p, i) => <p key={i}>{p}</p>)}
          {data.outsideMainTimeline && <><h2>{data.outsideMainTimelineHeading}</h2>{data.outsideMainTimeline.map((o) => <p key={o.title}><Link to={`/title/${o.title}`}>▸</Link> {o.text}</p>)}</>}
        </section>
      </div>
    </>
  )
}

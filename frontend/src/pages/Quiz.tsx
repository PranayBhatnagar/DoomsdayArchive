import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { api, useApi } from '../lib/api'
import { Failure, Img, Loading, PageHead } from '../components/ui'

interface Q { title: string; intro: string; questions: { question: string; answers: { text: string; points: Record<string, number> }[] }[]; results: { slug: string; name: string; image?: string; color?: string }[]; howItWorks: string[]; scoring: { traitMeta: Record<string, { label: string; color: string }> } }
interface Card { trait: string; label: string; color: string; level: number }
interface Res { slug: string; name: string; realName?: string | null; line: string; why: string; color: string; image: string | null; match: number }
interface Score { result: Res; runnersUp: Res[]; card: Card[] }

export default function Quiz() {
  const { data, error } = useApi<Q>('/quiz')
  const [answers, setAnswers] = useState<number[]>([])
  const [score, setScore] = useState<Score | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  const qi = answers.length
  const q = data.questions[qi]

  const pick = async (i: number) => {
    const next = [...answers, i]
    setAnswers(next)
    if (next.length === data.questions.length) {
      try { setScore(await api.post<Score>('/quiz/score', { answers: next })); setTimeout(() => setFlipped(true), 700) } catch (e) { setErr((e as Error).message) }
    }
  }
  const reset = () => { setAnswers([]); setScore(null); setFlipped(false) }

  return (
    <>
      <PageHead eyebrow={`Ten questions · ${data.results.length} possible fates`} title={data.title} lede={data.intro} />
      <div className="wrap quiz">
        {!score && q && (
          <div className="quiz__stage">
            <div className="quiz__progress" aria-label={`Question ${qi + 1} of ${data.questions.length}`}>
              {data.questions.map((_, i) => <span key={i} data-on={i < qi} data-now={i === qi} />)}
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={qi} initial={{ opacity: 0, x: 60, rotateY: -20 }} animate={{ opacity: 1, x: 0, rotateY: 0 }} exit={{ opacity: 0, x: -60, rotateY: 20 }} transition={{ duration: 0.4 }} className="panel panel--glow quiz__card">
                <p className="eyebrow">Question {qi + 1} / {data.questions.length}</p>
                <h2 className="display display--md">{q.question}</h2>
                <ol className="list-reset quiz__answers">
                  {q.answers.map((a, i) => (
                    <li key={i}><button className="quiz__answer" onClick={() => pick(i)}><span className="mono quiz__key">{'ABCD'[i]}</span>{a.text}</button></li>
                  ))}
                </ol>
                {qi > 0 && <button className="btn btn--sm" onClick={() => setAnswers(answers.slice(0, -1))}>← Back</button>}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        {score && (
          <div className="quiz__result">
            <button className={`fate-card ${flipped ? 'is-flipped' : ''}`} onClick={() => setFlipped(!flipped)} aria-label={flipped ? `Your result: ${score.result.name}. Click to flip.` : 'Turn over your card'} style={{ ['--c' as string]: score.result.color }}>
              <span className="fate-card__inner">
                <span className="fate-card__back"><span className="fate-card__sigil" aria-hidden /><span className="display display--sm gilded">Turn your card</span></span>
                <span className="fate-card__front">
                  <span className="fate-card__img"><Img src={score.result.image} alt="" /></span>
                  <span className="fate-card__match mono">{score.result.match}% MATCH</span>
                  <span className="display display--md">{score.result.name}</span>
                  <span className="mono faint">{score.result.realName}</span>
                  <span className="fate-card__traits">
                    {score.card.map((c) => <span key={c.trait} className="fate-card__trait"><small>{c.label}</small><span className="fate-card__bar"><span style={{ width: `${c.level * 10}%`, background: c.color }} /></span><b className="mono">{c.level}</b></span>)}
                  </span>
                </span>
              </span>
            </button>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: flipped ? 1 : 0 }} className="stack">
              <p className="eyebrow">Your fate</p>
              <h2 className="display display--lg gilded">{score.result.name}</h2>
              <p className="arcane" style={{ fontSize: '1.2rem' }}>{score.result.line}</p>
              <p className="lede">{score.result.why}</p>
              <p className="eyebrow">Also in your orbit</p>
              <ul className="row list-reset">{score.runnersUp.map((r) => <li key={r.slug}><Link className="cast__item" to={`/characters/${r.slug}`}><span className="avatar"><Img src={r.image} alt="" /></span><span><b>{r.name}</b><small className="faint mono">{r.match}%</small></span></Link></li>)}</ul>
              <div className="row"><Link className="btn btn--emerald" to={`/characters/${score.result.slug}`}>Read their dossier →</Link><button className="btn" onClick={reset}>Take it again</button></div>
            </motion.div>
          </div>
        )}
        <details className="panel panel--tight" style={{ marginTop: 'var(--s-7)' }}><summary className="eyebrow" style={{ cursor: 'pointer' }}>How it works</summary>{data.howItWorks.map((p, i) => <p key={i} className="muted" style={{ marginTop: 'var(--s-3)' }}>{p}</p>)}</details>
      </div>
    </>
  )
}

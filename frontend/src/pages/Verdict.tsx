import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { api } from '../lib/api'
import type { Verdict as V } from '../lib/types'
import { drawDecree } from '../lib/decree'
import { useArchive } from '../lib/store'
import { phaseColor } from '../lib/format'
import { Loading, PageHead, Reveal } from '../components/ui'
import { LedgerChecklist } from '../components/LedgerChecklist'
import { useApi } from '../lib/api'
import type { Title } from '../lib/types'

export default function Verdict() {
  const watched = useArchive((s) => s.watched)
  const deviceId = useArchive((s) => s.deviceId)
  const adopt = useArchive((s) => s.adopt)
  const [name, setName] = useState(() => localStorage.getItem('ltv-name') ?? '')
  const [v, setV] = useState<V | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [transfer, setTransfer] = useState('')
  const cv = useRef<HTMLCanvasElement>(null)
  const hasVerdict = useRef(false)
  const titles = useApi<Title[]>('/titles')
  const judgement = useRef<HTMLDivElement>(null)
  const toJudgement = () => judgement.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })

  useEffect(() => {
    const id = setTimeout(() => {
      api.post<V>('/verdict', { watched, name: name || null }).then((r) => { setV(r); setErr(null) }).catch((e) => setErr(e.message))
    }, hasVerdict.current ? 900 : 0) // first verdict at once; later, wait for a pause so a burst of swipes becomes one request
    return () => clearTimeout(id)
  }, [watched, name])
  useEffect(() => { if (v) hasVerdict.current = true }, [v])
  useEffect(() => {
    if (!v || !cv.current || !titles.data) return
    const list = titles.data, set = new Set(watched)
    document.fonts.ready.then(() => cv.current && drawDecree(cv.current, v, { titles: list, watched: set }))
  }, [v, titles.data, watched])

  const download = () => {
    if (!cv.current) return
    const a = document.createElement('a'); a.download = `latverian-decree-${v?.decreeNumber}.png`; a.href = cv.current.toDataURL('image/png'); a.click()
  }
  const share = async () => {
    if (!cv.current || !v) return
    const blob = await new Promise<Blob | null>((r) => cv.current!.toBlob(r))
    const file = blob && new File([blob], 'decree.png', { type: 'image/png' })
    if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Doom has judged me', text: `I am ${v.rank}. ${v.percent}% of the MCU witnessed.` })
    else download()
  }

  return (
    <div className="verdict-page">
      <PageHead eyebrow="Judgement of Latveria" title="Doom's Verdict" lede="Mark what you've watched, then Doom judges you, and inscribes your name on a decree you can share.">
        <div className="row" style={{ marginTop: 'var(--s-4)' }}>
          <a className="btn btn--sm" href="#ledger-pick-h">① Your ledger</a>
          <button className="btn btn--sm" onClick={toJudgement}>② Doom's judgement ↓</button>
        </div>
      </PageHead>
      <div className="wrap">
        {titles.data ? <LedgerChecklist titles={titles.data} onFinished={toJudgement} /> : <Loading label="Unrolling the ledger…" rows={2} />}
      </div>
      <div className="wrap verdict-step" ref={judgement}>
        <p className="eyebrow">Step 2 · Doom's judgement</p>
        <h2 className="display display--md gilded">The verdict</h2>
      </div>
      <div className="wrap verdict">
        <div className="stack">
          <label className="field">Your name (optional)<input className="input" maxLength={40} value={name} onChange={(e) => { setName(e.target.value); localStorage.setItem('ltv-name', e.target.value) }} placeholder="Subject #…" /></label>
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
          {v && (
            <motion.div key={v.rank} className="panel panel--glow verdict__rank" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
              <p className="eyebrow">Your rank</p>
              <p className="display display--md gilded">{v.rank}</p>
              <p className="arcane" style={{ fontSize: '1.1rem', marginTop: 'var(--s-3)' }}>“{v.judgement}”</p>
              <p className="muted">{v.taunt}</p>
              <div className="stat-row" style={{ marginTop: 'var(--s-4)' }}>
                <div className="stat"><div className="stat__num">{v.percent}%</div><div className="stat__label">Chronicle</div></div>
                <div className="stat"><div className="stat__num">{v.hoursWatched}h</div><div className="stat__label">Served</div></div>
                <div className="stat"><div className="stat__num">{v.doomsdayReadiness}%</div><div className="stat__label">Doomsday-ready</div></div>
              </div>
              {v.allegiance && <p className="mono faint" style={{ marginTop: 'var(--s-3)' }}>Detected allegiance: <span className="arcane">{v.allegiance}</span></p>}
              {v.nextMandate && <p style={{ marginTop: 'var(--s-3)' }}>Next mandate: <Link to={`/title/${v.nextMandate.slug}`}>{v.nextMandate.title} →</Link></p>}
            </motion.div>
          )}
          {v && (
            <Reveal>
              <div className="panel panel--tight">
                <p className="eyebrow">By phase</p>
                <ul className="list-reset phase-bars">
                  {v.byPhase.map((p) => (
                    <li key={p.phase}><span className="mono">P{p.phase}</span><span className="phase-bars__track"><span style={{ width: `${(100 * p.watched) / Math.max(1, p.total)}%`, background: phaseColor(p.phase) }} /></span><span className="mono faint">{p.watched}/{p.total}</span></li>
                  ))}
                </ul>
              </div>
            </Reveal>
          )}
          <details className="panel panel--tight">
            <summary className="eyebrow" style={{ cursor: 'pointer' }}>Carry your ledger to another device</summary>
            <p className="muted" style={{ marginTop: 'var(--s-3)' }}>Your progress syncs to the archive under this key. Paste it on another device to continue there.</p>
            <code className="mono arcane" style={{ userSelect: 'all', wordBreak: 'break-all' }}>{deviceId}</code>
            <form className="row" style={{ marginTop: 'var(--s-3)' }} onSubmit={(e) => { e.preventDefault(); if (/^[A-Za-z0-9_-]{8,64}$/.test(transfer.trim())) { void adopt(transfer.trim()); setTransfer('') } }}>
              <input className="input" style={{ flex: 1 }} aria-label="Paste a ledger key" placeholder="Paste a key…" value={transfer} onChange={(e) => setTransfer(e.target.value)} />
              <button className="btn btn--sm" type="submit">Merge</button>
            </form>
          </details>
        </div>
        <div className="verdict__card">
          <canvas ref={cv} className="decree" role="img" aria-label={v ? `Latverian decree: ${v.rank}, ${v.percent} percent` : 'Decree loading'} />
          <div className="row" style={{ justifyContent: 'center', marginTop: 'var(--s-4)' }}>
            <button className="btn btn--gold" onClick={download} disabled={!v}>Download decree</button>
            <button className="btn" onClick={share} disabled={!v}>Share</button>
          </div>
        </div>
      </div>
    </div>
  )
}

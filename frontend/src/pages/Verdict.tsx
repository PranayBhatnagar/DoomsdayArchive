import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { api } from '../lib/api'
import type { Verdict as V } from '../lib/types'
import { useArchive } from '../lib/store'
import { phaseColor } from '../lib/format'
import { Loading, PageHead, Reveal } from '../components/ui'
import { LedgerChecklist } from '../components/LedgerChecklist'
import { useApi } from '../lib/api'
import type { Title } from '../lib/types'

/** Draws the shareable "Latverian Decree" card to a canvas (1080×1350, Instagram portrait). */
function drawDecree(cv: HTMLCanvasElement, v: V) {
  const W = 1080, H = 1350
  cv.width = W; cv.height = H
  const g = cv.getContext('2d')!
  const bg = g.createRadialGradient(W / 2, H * 0.38, 50, W / 2, H / 2, H * 0.8)
  bg.addColorStop(0, '#0f3d29'); bg.addColorStop(0.55, '#06120c'); bg.addColorStop(1, '#020403')
  g.fillStyle = bg; g.fillRect(0, 0, W, H)
  // gilded double border
  g.strokeStyle = '#c9a227'; g.lineWidth = 6; g.strokeRect(36, 36, W - 72, H - 72)
  g.lineWidth = 2; g.strokeRect(56, 56, W - 112, H - 112)
  // sigil rings
  g.save(); g.translate(W / 2, 430); g.strokeStyle = 'rgba(61,255,154,0.6)'; g.shadowColor = '#3dff9a'; g.shadowBlur = 24
  for (const [r, d] of [[250, [] as number[]], [215, [10, 8]], [150, []]] as const) { g.setLineDash(d); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke() }
  g.setLineDash([])
  // progress arc in gold
  g.strokeStyle = '#f0cf6a'; g.shadowColor = '#f0cf6a'; g.lineWidth = 16; g.lineCap = 'round'
  g.beginPath(); g.arc(0, 0, 185, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * v.percent) / 100); g.stroke()
  g.shadowBlur = 0; g.fillStyle = '#e6efe9'; g.textAlign = 'center'
  g.font = '900 150px Cinzel'; g.fillText(`${v.percent}%`, 0, 40)
  g.font = '600 26px "JetBrains Mono"'; g.fillStyle = '#7e9188'; g.fillText(`${v.watched} / ${v.total} TITLES WITNESSED`, 0, 95)
  g.restore()
  g.textAlign = 'center'
  g.font = '600 26px "JetBrains Mono"'; g.fillStyle = '#c9a227'; g.fillText('BY ORDER OF THE MONARCH OF LATVERIA', W / 2, 130)
  // The subject's name stands alone ("PRANAY BHATNAGAR"); "THE SUBJECT" only when no name is given.
  g.fillStyle = '#e6efe9'
  fitText(g, v.name ? v.name.toUpperCase() : 'THE SUBJECT', W / 2, 760, W - 200, v.name ? 48 : 34, 24, 700)
  g.font = '500 30px "Chakra Petch"'; g.fillText('IS HEREBY PROCLAIMED', W / 2, 806)
  const grad = g.createLinearGradient(0, 830, 0, 920); grad.addColorStop(0, '#fff3c4'); grad.addColorStop(0.5, '#f0cf6a'); grad.addColorStop(1, '#8a6a12')
  g.fillStyle = grad; g.font = '900 64px Cinzel'
  wrap(g, v.rank.toUpperCase(), W / 2, 890, W - 200, 70)
  g.fillStyle = '#3dff9a'; g.font = 'italic 500 30px "Chakra Petch"'
  wrap(g, `“${v.judgement}”`, W / 2, 1030, W - 240, 40)
  g.font = '600 24px "JetBrains Mono"'; g.fillStyle = '#7e9188'
  g.fillText(`${v.hoursWatched}H SERVED · ${v.hoursRemaining}H REMAIN · DOOMSDAY READINESS ${v.doomsdayReadiness}%`, W / 2, 1180)
  g.fillStyle = '#c9a227'; g.fillText(`DECREE ${v.decreeNumber} · DOOMSDAY ARCHIVE`, W / 2, 1250)
}
/** Draws one line of Cinzel, shrinking the font until it fits `max` px (down to `min`). */
function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, min: number, weight: number) {
  let s = size
  do { g.font = `${weight} ${s}px Cinzel`; s -= 2 } while (g.measureText(text).width > max && s >= min)
  g.fillText(text, x, y, max) // maxWidth as a final safety net for extreme names
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(' '); let line = ''; let yy = y
  for (const w of words) {
    const test = line ? line + ' ' + w : w
    if (g.measureText(test).width > max && line) { g.fillText(line, x, yy); line = w; yy += lh } else line = test
  }
  g.fillText(line, x, yy)
}

export default function Verdict() {
  const watched = useArchive((s) => s.watched)
  const deviceId = useArchive((s) => s.deviceId)
  const adopt = useArchive((s) => s.adopt)
  const [name, setName] = useState(() => localStorage.getItem('ltv-name') ?? '')
  const [v, setV] = useState<V | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [transfer, setTransfer] = useState('')
  const cv = useRef<HTMLCanvasElement>(null)
  const titles = useApi<Title[]>('/titles')
  const judgement = useRef<HTMLDivElement>(null)
  const toJudgement = () => judgement.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })

  useEffect(() => {
    const id = setTimeout(() => {
      api.post<V>('/verdict', { watched, name: name || null }).then((r) => { setV(r); setErr(null) }).catch((e) => setErr(e.message))
    }, 900) // wait for a pause: a burst of swipes becomes one request
    return () => clearTimeout(id)
  }, [watched, name])
  useEffect(() => { if (v && cv.current) document.fonts.ready.then(() => cv.current && drawDecree(cv.current, v)) }, [v])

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

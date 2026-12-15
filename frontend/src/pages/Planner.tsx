import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { api, useApi } from '../lib/api'
import type { Plan } from '../lib/types'
import { useArchive } from '../lib/store'
import { fmtDate, runtime } from '../lib/format'
import { Failure, Loading, PageHead, Stat } from '../components/ui'

interface Meta {
  intro: string
  titles: { slug: string; title: string; type: string; saga: string; minutes: number }[]
  presets: { scope: string; label: string }[]
  hourOptions: number[]
  customHours: { min: number; max: number; step: number }
  guides: { slug: string; title: string; items: string[] }[]
}
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

export default function Planner() {
  const { data: meta, error } = useApi<Meta>('/planner')
  const watched = useArchive((s) => s.watched)
  const [scope, setScope] = useState('all')
  const [hours, setHours] = useState(3)
  const [start, setStart] = useState(today())
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6])
  const [skip, setSkip] = useState(true)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [busy, setBusy] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const slugs = useMemo(() => {
    if (!meta) return []
    const t = meta.titles
    if (scope.startsWith('guide:')) return meta.guides.find((g) => g.slug === scope.slice(6))?.items ?? []
    return t.filter((x) => scope === 'all' || (scope === 'films' && x.type === 'MOVIE') || x.saga === scope).map((x) => x.slug)
  }, [meta, scope])

  useEffect(() => {
    if (!meta || !slugs.length || !days.length) return
    setBusy(true)
    const id = setTimeout(() => {
      api.post<Plan>('/planner/plan', { slugs, minutesPerDay: Math.round(hours * 60), startDate: start, weekdays: days, skipWatched: skip ? watched : [] })
        .then(setPlan).finally(() => setBusy(false))
    }, 200)
    return () => clearTimeout(id)
  }, [meta, slugs, hours, start, days, skip, watched])

  if (error) return <Failure error={error} />
  if (!meta) return <Loading />
  const visible = showAll ? plan?.days : plan?.days.slice(0, 14)

  return (
    <>
      <PageHead eyebrow="Strategic campaign" title="Binge Planner" lede={meta.intro} />
      <div className="wrap planner">
        <form className="panel planner__form stack" onSubmit={(e) => e.preventDefault()} aria-label="Plan settings">
          <label className="field">What to watch
            <select className="input" value={scope} onChange={(e) => setScope(e.target.value)}>
              <optgroup label="Scopes">{meta.presets.map((p) => <option key={p.scope} value={p.scope}>{p.label}</option>)}</optgroup>
              <optgroup label="Guides">{meta.guides.map((g) => <option key={g.slug} value={`guide:${g.slug}`}>{g.title}</option>)}</optgroup>
            </select>
          </label>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ marginBottom: 6 }}>Time per day</legend>
            <div className="segmented">{meta.hourOptions.map((h) => <button type="button" key={h} aria-pressed={hours === h} onClick={() => setHours(h)}>{h}h</button>)}</div>
            <input className="planner__range" type="range" min={meta.customHours.min} max={meta.customHours.max} step={meta.customHours.step} value={hours} onChange={(e) => setHours(Number(e.target.value))} aria-label="Hours per day" />
            <span className="mono arcane">{hours} hours / day</span>
          </fieldset>
          <label className="field">Start date<input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ marginBottom: 6 }}>Viewing days</legend>
            <div className="segmented">{WEEK.map((d, i) => <button type="button" key={d} aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort())}>{d}</button>)}</div>
          </fieldset>
          <label className="row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Skip what I've watched ({watched.length} ticked)</label>
        </form>

        <div aria-live="polite" aria-busy={busy}>
          {!days.length ? <p className="empty">Pick at least one viewing day. Even Doom rests… never, actually.</p> : plan && (
            <>
              <motion.div key={plan.finishDate} className="panel panel--glow planner__finish" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <p className="eyebrow">You conquer the backlog on</p>
                <p className="display display--md gilded">{plan.dayCount ? fmtDate(plan.finishDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Already complete'}</p>
                <div className="stat-row" style={{ marginTop: 'var(--s-4)' }}><Stat num={plan.titleCount} label="Titles" /><Stat num={runtime(plan.totalMinutes)} label="Time left" /><Stat num={plan.dayCount} label="Days" /></div>
              </motion.div>
              <ol className="list-reset planner__days">
                {visible?.map((d, i) => (
                  <li key={d.date} className="planner__day">
                    <div className="planner__date"><b className="mono">{String(i + 1).padStart(2, '0')}</b><span>{fmtDate(d.date)}</span><small className="faint mono">{runtime(d.minutes)}</small></div>
                    <ul className="list-reset">
                      {d.items.map((it) => (
                        <li key={it.slug + it.part} className="planner__item">
                          <Link to={`/title/${it.slug}`}>{it.title}</Link>
                          <span className="chip">{it.part === 'full' ? runtime(it.minutes) : `${it.part} · ${runtime(it.minutes)}`}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
              {plan.days.length > 14 && <button className="btn" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer days' : `Show the other ${plan.days.length - 14} days`}</button>}
            </>
          )}
        </div>
      </div>
    </>
  )
}

import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useApi } from '../lib/api'
import type { Character, Constellation } from '../lib/types'
import { Stage } from '../three/Stage'
import { ConstellationScene, affiliationColor } from '../three/ConstellationScene'
import { Failure, Img, Loading, Reveal, Stat } from '../components/ui'

export default function Characters() {
  const graph = useApi<Constellation>('/constellation')
  const roster = useApi<Character[]>('/characters')
  const [selected, setSelected] = useState<string | null>(null)
  const [aff, setAff] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q.trim().toLowerCase())
  const sel = roster.data?.find((c) => c.slug === selected)
  const list = useMemo(() => (roster.data ?? []).filter((c) => (!aff || c.affiliation === aff) && (!dq || `${c.name} ${c.realName ?? ''} ${c.affiliation}`.toLowerCase().includes(dq))), [roster.data, aff, dq])

  if (graph.error || roster.error) return <Failure error={graph.error || roster.error} />
  if (!graph.data || !roster.data) return <Loading label="Charting the constellation…" />
  const alive = roster.data.filter((c) => c.status === 'ALIVE').length

  return (
    <>
      <section className="const-wrap" aria-label="Character constellation">
        <Stage className="const-stage" label="Interactive 3D constellation of 105 MCU characters grouped by affiliation; lines link characters who share titles" camera={{ position: [0, 6, 34], fov: 50 }} bloom={1.2}>
          <ConstellationScene data={graph.data} selected={selected} onSelect={setSelected} filter={aff} />
        </Stage>
        <div className="const-overlay wrap--wide">
          <div className="const-title">
            <p className="eyebrow">Multiversal census</p>
            <h1 className="display display--md gilded">The Constellation</h1>
            <p className="lede">{roster.data.length} souls, clustered by allegiance. Every line is a shared story. Drag to orbit, scroll to zoom, click a star.</p>
          </div>
          <AnimatePresence>
            {sel && (
              <motion.aside key={sel.slug} className="const-card panel panel--glow" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} aria-live="polite">
                <button className="const-card__close" onClick={() => setSelected(null)} aria-label="Close character card">✕</button>
                <div className="const-card__head">
                  <span className="avatar" style={{ width: 72, height: 72 }}><Img src={sel.thumb || sel.portrait} alt="" /></span>
                  <div><h2 className="display display--sm">{sel.name}</h2><p className="mono faint">{sel.realName || sel.affiliation}</p></div>
                </div>
                <p className="muted">{sel.bio}</p>
                <ul className="list-reset const-card__powers">{sel.powers.map((p) => <li key={p}>✦ {p}</li>)}</ul>
                <p className="mono faint">{sel.appearances.length} appearances · {sel.status === 'ALIVE' ? 'Alive' : 'Fallen'}</p>
                <Link className="btn btn--emerald btn--sm" to={`/characters/${sel.slug}`}>Full dossier →</Link>
              </motion.aside>
            )}
          </AnimatePresence>
          {/* Phones: one compact dropdown instead of 30 chips (CSS shows one or the other). */}
          <label className="const-filter">
            <span className="sr-only">Filter characters by allegiance</span>
            <span className="const-filter__dot" aria-hidden style={{ background: aff ? affiliationColor(aff, graph.data.clusters) : 'var(--gold)' }} />
            <select value={aff ?? ''} onChange={(e) => { setAff(e.target.value || null); setSelected(null) }}>
              <option value="">All allegiances · {roster.data.length}</option>
              {graph.data.clusters.map((c) => <option key={c.name} value={c.name}>{c.name} · {c.size}</option>)}
            </select>
            <span className="const-filter__caret" aria-hidden>▾</span>
          </label>
          <div className="const-legend" role="group" aria-label="Filter by affiliation">
            <button className="chip" aria-pressed={!aff} onClick={() => setAff(null)}>All</button>
            {graph.data.clusters.map((c) => (
              <button key={c.name} className="chip" aria-pressed={aff === c.name} onClick={() => setAff(aff === c.name ? null : c.name)} style={{ color: affiliationColor(c.name, graph.data!.clusters), borderColor: aff === c.name ? 'currentColor' : undefined }}>{c.name} · {c.size}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap section" aria-labelledby="roster-h">
        <Reveal><p className="eyebrow">Full roster</p><h2 id="roster-h" className="display display--lg gilded">Dossiers</h2></Reveal>
        <div className="stat-row" style={{ margin: 'var(--s-5) 0' }}>
          <Stat num={roster.data.length} label="Roster" /><Stat num={<span className="arcane">{alive}</span>} label="Alive" /><Stat num={roster.data.length - alive} label="Fallen" /><Stat num={graph.data.clusters.length} label="Allegiances" />
        </div>
        <div className="row" style={{ marginBottom: 'var(--s-4)' }}>
          <label className="field" style={{ flex: '1 1 320px' }}>Search the roster<input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, real name or affiliation…" /></label>
          {aff && <button className="btn btn--sm" onClick={() => setAff(null)}>Clear “{aff}” ✕</button>}
          <span className="mono faint" role="status">{list.length} match</span>
        </div>
        {list.length === 0 ? <p className="empty">No such individual in Latverian records.</p> : (
          <ul className="grid grid--6 list-reset">
            {list.map((c, i) => (
              <Reveal key={c.slug} delay={Math.min(i, 12) * 0.02}>
                <li>
                  <Link to={`/characters/${c.slug}`} className="tile hero-tile">
                    <div className="portrait"><Img src={c.thumb || c.portrait} alt="" />{c.status === 'DECEASED' && <span className="hero-tile__fallen">Fallen</span>}</div>
                    <div className="tile__body"><b>{c.name}</b><small className="faint mono" style={{ display: 'block' }}>{c.affiliation !== 'None' ? c.affiliation : '—'}</small></div>
                  </Link>
                </li>
              </Reveal>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

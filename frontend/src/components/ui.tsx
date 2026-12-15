import { motion, type HTMLMotionProps } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useArchive, useIsWatched } from '../lib/store'
import { phaseColor, mediaLabel } from '../lib/format'

/** Fade-and-rise on scroll into view. */
export function Reveal({ children, delay = 0, ...rest }: { children: ReactNode; delay?: number } & HTMLMotionProps<'div'>) {
  return (
    <motion.div initial={{ opacity: 0, y: 28, filter: 'blur(6px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }} {...rest}>
      {children}
    </motion.div>
  )
}

export function PageHead({ eyebrow, title, lede, crumbs, children }: { eyebrow: string; title: ReactNode; lede?: ReactNode; crumbs?: { label: string; to?: string }[]; children?: ReactNode }) {
  return (
    <header className="page-head wrap">
      {crumbs && (
        <nav className="crumbs" aria-label="Breadcrumb">
          {crumbs.map((c, i) => (
            <span key={i}>{c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}{i < crumbs.length - 1 && <span aria-hidden> ⟩ </span>}</span>
          ))}
        </nav>
      )}
      <motion.p className="eyebrow" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }} style={{ marginTop: 'var(--s-4)' }}>{eyebrow}</motion.p>
      <motion.h1 className="display display--lg gilded" initial={{ opacity: 0, y: 30, letterSpacing: '0.2em' }} animate={{ opacity: 1, y: 0, letterSpacing: '0.04em' }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}>{title}</motion.h1>
      {lede && <motion.p className="lede" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 0.8 }}>{lede}</motion.p>}
      {children}
    </header>
  )
}

export function WatchToggle({ slug, title, size = 40 }: { slug: string; title: string; size?: number }) {
  const on = useIsWatched(slug)
  const toggle = useArchive((s) => s.toggle)
  return (
    <button type="button" className="sigil-check" style={{ width: size, height: size }} aria-pressed={on} aria-label={on ? `Mark ${title} as not watched` : `Mark ${title} as watched`} title={on ? 'Watched — click to undo' : 'Mark as watched'} onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(slug) }}>
      <svg viewBox="0 0 24 24" fill="none" stroke="#02140b" strokeWidth="3.2" strokeLinecap="square" aria-hidden><path d="M4 12.5l5 5L20 6.5" /></svg>
    </button>
  )
}

export function PhaseChip({ phase }: { phase: number | string }) {
  return <span className="chip chip--phase" style={{ ['--phase-color' as string]: phaseColor(phase) }}>Phase {phase}</span>
}
export function MediaChip({ type }: { type: string }) { return <span className="chip">{mediaLabel(type)}</span> }

export function Loading({ label = 'Consulting the archive…', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="wrap" role="status" aria-busy="true" aria-label={label} style={{ paddingBlock: 'var(--s-7)' }}>
      <p className="eyebrow arcane" style={{ animation: 'pulse-glow 1.2s infinite' }}>{label}</p>
      <div className="grid" style={{ marginTop: 'var(--s-4)' }}>
        {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" style={{ height: 72 }} />)}
      </div>
    </div>
  )
}

export function Failure({ error }: { error?: Error }) {
  const status = (error as { status?: number } | undefined)?.status
  const busy = status === 429
  return (
    <div className="wrap empty" role="alert">
      <p className="display display--sm" style={{ color: busy ? 'var(--gold-bright)' : 'var(--danger)' }}>{busy ? 'Slow down, subject' : 'Transmission severed'}</p>
      <p>{busy ? 'Too many requests from your connection in a short time. Wait a few seconds, then try again.' : 'The archive did not answer. It may be waking up; give it a moment and try again.'}</p>
      <button className="btn" onClick={() => location.reload()}>Try again</button>
    </div>
  )
}

export function Stat({ num, label }: { num: ReactNode; label: string }) {
  return <div className="stat"><div className="stat__num">{num}</div><div className="stat__label">{label}</div></div>
}

export function Img({ src, alt, ...rest }: { src?: string | null; alt: string } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'>) {
  if (!src) return <div aria-hidden style={{ width: '100%', height: '100%', background: 'radial-gradient(circle, var(--latveria) 0%, var(--gunmetal) 70%)' }} />
  return <img src={src} alt={alt} loading="lazy" decoding="async" {...rest} />
}

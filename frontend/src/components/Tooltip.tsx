import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './tooltip.css'

interface Props {
  /** What the control does, in plain words. */
  content: ReactNode
  /** Optional short heading shown in gold above the text. */
  title?: string
  children: ReactElement<Record<string, unknown>>
  delay?: number
}

const GAP = 10
const MARGIN = 8
const canHover = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

/**
 * Accessible tooltip (WAI-ARIA tooltip pattern, WCAG 1.4.13):
 * - opens on hover (after a short delay) and on keyboard focus;
 * - is hoverable (moving the pointer onto it keeps it open) and dismissible with Escape;
 * - linked to its trigger with aria-describedby so screen readers read it;
 * - rendered in a portal and clamped to the viewport, flipping above the trigger near the bottom edge.
 */
export function Tooltip({ content, title, children, delay = 280 }: Props) {
  const id = useId()
  const wrap = useRef<HTMLSpanElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean; arrow: number } | null>(null)

  const show = useCallback((immediate = false) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(true), immediate ? 0 : delay)
  }, [delay])
  const hide = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(false), 80)
  }, [])

  // Measure after the tooltip renders so we know its size, then place it.
  useEffect(() => {
    if (!open || !wrap.current || !tip.current) return
    const r = wrap.current.getBoundingClientRect()
    const t = tip.current.getBoundingClientRect()
    const above = r.bottom + GAP + t.height > window.innerHeight - MARGIN
    const centre = r.left + r.width / 2
    const left = Math.min(Math.max(MARGIN, centre - t.width / 2), window.innerWidth - t.width - MARGIN)
    setPos({ top: above ? r.top - GAP - t.height : r.bottom + GAP, left, above, arrow: centre - left })
  }, [open])

  useEffect(() => {
    if (!open) { setPos(null); return }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const away = () => setOpen(false)
    addEventListener('keydown', esc)
    addEventListener('scroll', away, { passive: true })
    return () => { removeEventListener('keydown', esc); removeEventListener('scroll', away) }
  }, [open])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const trigger = isValidElement(children)
    ? cloneElement(children, { 'aria-describedby': [children.props['aria-describedby'], id].filter(Boolean).join(' ') })
    : children

  return (
    <span
      ref={wrap}
      className="tip-anchor"
      onMouseEnter={() => canHover() && show()}
      onMouseLeave={hide}
      onFocus={(e) => { if ((e.target as HTMLElement).matches(':focus-visible')) show(true) }}
      onBlur={hide}
    >
      {trigger}
      {/* Always in the DOM (hidden) so aria-describedby resolves for screen readers. */}
      {createPortal(
        <div
          ref={tip}
          id={id}
          role="tooltip"
          className={`tip ${open && pos ? 'is-open' : ''} ${pos?.above ? 'is-above' : ''}`}
          style={pos ? { top: pos.top, left: pos.left, ['--arrow' as string]: `${pos.arrow}px` } : undefined}
          hidden={!open}
          onMouseEnter={() => show(true)}
          onMouseLeave={hide}
        >
          {title && <strong className="tip__title">{title}</strong>}
          <span className="tip__body">{content}</span>
        </div>,
        document.body,
      )}
    </span>
  )
}

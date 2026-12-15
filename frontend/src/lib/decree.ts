import type { Title, Verdict } from './types'

/** Colours the decree is painted with (kept separate so palettes can swap them). */
export interface DecreeColors {
  bgInner: string; bgMid: string; bgOuter: string
  accent: string        // lit segments, quote, glows
  metal: string         // trims, labels, sigil
  metalLight: string; metalDeep: string // rank gradient
  ink: string; muted: string
  seal: string          // wax seal fill
}

export const NEON_DECREE: DecreeColors = {
  bgInner: '#0f3d29', bgMid: '#06120c', bgOuter: '#020403',
  accent: '#3dff9a', metal: '#c9a227', metalLight: '#fff3c4', metalDeep: '#8a6a12',
  ink: '#e6efe9', muted: '#8a9d93', seal: '#0b4a2a',
}

export const DECREE_W = 1080
export const DECREE_H = 1350

interface Opts { titles: Title[]; watched: Set<string>; colors?: DecreeColors; issued?: Date }

/**
 * Paints the shareable "Decree of Judgement" (1080×1350, Instagram portrait).
 * Layout is top-to-bottom with fixed bands so nothing can overlap:
 * header · 55-segment ring · proclamation · quote · stats · seal & signature.
 */
export function drawDecree(cv: HTMLCanvasElement, v: Verdict, { titles, watched, colors = NEON_DECREE, issued = new Date() }: Opts) {
  const W = DECREE_W, H = DECREE_H, C = colors, cx = W / 2
  cv.width = W; cv.height = H
  const g = cv.getContext('2d')!
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'

  // ── background + double frame ──
  const bg = g.createRadialGradient(cx, 470, 40, cx, H / 2, H * 0.85)
  bg.addColorStop(0, C.bgInner); bg.addColorStop(0.55, C.bgMid); bg.addColorStop(1, C.bgOuter)
  g.fillStyle = bg; g.fillRect(0, 0, W, H)
  g.strokeStyle = C.metal; g.lineWidth = 6; g.strokeRect(32, 32, W - 64, H - 64)
  g.lineWidth = 1.5; g.strokeRect(50, 50, W - 100, H - 100)
  for (const [x, y] of [[50, 50], [W - 50, 50], [50, H - 50], [W - 50, H - 50]]) { // corner studs
    g.fillStyle = C.metal; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill()
  }

  // ── header ──
  sigil(g, cx, 112, 26, C.metal, C.accent)
  spaced(g, 'BY ORDER OF VICTOR VON DOOM · MONARCH OF LATVERIA', cx, 178, '600 21px "JetBrains Mono"', C.metal, 3)
  spaced(g, 'DECREE OF JUDGEMENT', cx, 238, '900 46px Cinzel', C.ink, 6)
  rule(g, cx, 266, 520, C.metal)

  // Fixed vertical budget (px): header ≤ 266 · ring 262–600 · stats 660–735 · proclamation 790–1110 · footer 1180–1285.
  // ── 55-segment ring: one segment per title (story order), lit if witnessed ──
  const ringY = 432, R = 150, thick = 24
  const phases = [...new Set(titles.map((t) => t.phase))]
  const gapSeg = 0.012, gapPhase = 0.05
  const total = Math.PI * 2 - gapSeg * titles.length - gapPhase * phases.length
  const seg = total / Math.max(1, titles.length)
  let a = -Math.PI / 2 + gapPhase / 2
  let prevPhase = titles[0]?.phase
  g.lineCap = 'butt'; g.lineWidth = thick
  for (const t of titles) {
    if (t.phase !== prevPhase) { a += gapPhase; prevPhase = t.phase }
    const on = watched.has(t.slug)
    g.strokeStyle = on ? C.accent : withAlpha(C.ink, 0.1)
    g.shadowColor = on ? C.accent : 'transparent'; g.shadowBlur = on ? 14 : 0
    g.beginPath(); g.arc(cx, ringY, R, a, a + seg); g.stroke()
    a += seg + gapSeg
  }
  g.shadowBlur = 0
  g.strokeStyle = withAlpha(C.metal, 0.6); g.lineWidth = 1.5
  ring(g, cx, ringY, R + thick / 2 + 11); ring(g, cx, ringY, R - thick / 2 - 11, [6, 8])
  g.fillStyle = C.ink; g.font = '900 100px Cinzel'; g.fillText(`${v.percent}%`, cx, ringY + 22)
  g.fillStyle = C.muted; g.font = '600 24px "JetBrains Mono"'; g.fillText(`${v.watched} / ${v.total}`, cx, ringY + 66)
  spaced(g, 'CHRONICLES WITNESSED', cx, 638, '600 18px "JetBrains Mono"', C.muted, 4)

  // ── stats: three labelled columns, right under the ring they describe ──
  const statsY = 700
  const cols = [[`${v.hoursWatched}h`, 'HOURS SERVED'], [`${v.hoursRemaining}h`, 'HOURS REMAINING'], [`${v.doomsdayReadiness}%`, 'DOOMSDAY READY']]
  cols.forEach(([val, label], i) => {
    const x = cx + (i - 1) * 280
    g.fillStyle = C.ink; g.font = '700 38px Cinzel'; g.fillText(val, x, statsY)
    spaced(g, label, x, statsY + 30, '600 15px "JetBrains Mono"', C.muted, 2)
    if (i) { g.strokeStyle = withAlpha(C.metal, 0.45); g.lineWidth = 1; g.beginPath(); g.moveTo(x - 140, statsY - 34); g.lineTo(x - 140, statsY + 34); g.stroke() }
  })
  rule(g, cx, 776, 560, C.metal)

  // ── proclamation ──
  spaced(g, 'LET IT BE KNOWN THAT', cx, 830, '500 23px "Chakra Petch"', C.muted, 4)
  g.fillStyle = C.ink
  fitLine(g, v.name ? v.name.toUpperCase() : 'THIS SUBJECT', cx, 896, W - 220, v.name ? 62 : 46, 28, '700', 'Cinzel')
  spaced(g, 'IS HEREBY PROCLAIMED', cx, 942, '500 23px "Chakra Petch"', C.muted, 4)
  const grad = g.createLinearGradient(0, 960, 0, 1030)
  grad.addColorStop(0, C.metalLight); grad.addColorStop(0.5, C.metal); grad.addColorStop(1, C.metalDeep)
  g.fillStyle = grad
  // Rank: prefer one line (shrink down to 48px); wrap only if it still won't fit.
  const rank = v.rank.toUpperCase()
  let size = 66
  g.font = `900 ${size}px Cinzel`
  while (g.measureText(rank).width > W - 180 && size > 48) { size -= 2; g.font = `900 ${size}px Cinzel` }
  const rankLines = g.measureText(rank).width > W - 180 ? balance(g, rank, W - 180, g.font, 2) : [rank]
  rankLines.forEach((l, i) => g.fillText(l, cx, 1018 + i * (size + 4)))
  let y = 1018 + (rankLines.length - 1) * (size + 4)
  if (v.allegiance) { y += 40; spaced(g, `ALLEGIANCE · ${v.allegiance.toUpperCase()}`, cx, y, '600 18px "JetBrains Mono"', C.metal, 3) }

  // ── quote (balanced, max 2 lines) ──
  const qFont = 'italic 500 27px "Chakra Petch"'
  const q = balance(g, `“${v.judgement}”`, 840, qFont, 2)
  g.fillStyle = C.accent; g.font = qFont
  y += 52
  q.forEach((l, i) => g.fillText(l, cx, y + i * 36))

  // ── footer band: seal (left) · signature + issue line (right) ──
  const footY = 1238
  seal(g, 168, footY, 46, C)
  g.textAlign = 'right'
  g.fillStyle = C.metal; g.font = '600 34px Cinzel'; g.fillText('Victor von Doom', W - 112, footY - 4)
  g.strokeStyle = withAlpha(C.metal, 0.7); g.lineWidth = 1.5
  g.beginPath(); g.moveTo(W - 440, footY + 10); g.bezierCurveTo(W - 340, footY + 24, W - 210, footY - 2, W - 112, footY + 10); g.stroke()
  const date = issued.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
  g.fillStyle = C.muted; g.font = '600 16px "JetBrains Mono"'
  g.fillText(`ISSUED ${date} · ${v.decreeNumber} · DOOMSDAY ARCHIVE`, W - 112, footY + 40)
  g.textAlign = 'center'
}

// ───────────────────────── helpers ─────────────────────────

function withAlpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

function ring(g: CanvasRenderingContext2D, x: number, y: number, r: number, dash: number[] = []) {
  g.setLineDash(dash); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.setLineDash([])
}

function rule(g: CanvasRenderingContext2D, x: number, y: number, w: number, color: string) {
  const grd = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  grd.addColorStop(0, 'transparent'); grd.addColorStop(0.5, color); grd.addColorStop(1, 'transparent')
  g.strokeStyle = grd; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.stroke()
  g.fillStyle = color; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y); g.fill()
}

/** Letter-spaced text (canvas letterSpacing where supported, manual fallback otherwise). */
function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color: string, spacing: number) {
  g.font = font; g.fillStyle = color
  const ctx = g as CanvasRenderingContext2D & { letterSpacing?: string }
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${spacing}px`; g.fillText(text, x + spacing / 2, y); ctx.letterSpacing = '0px'
    return
  }
  const widths = [...text].map((ch) => g.measureText(ch).width)
  const total = widths.reduce((s, w) => s + w, 0) + spacing * (text.length - 1)
  const align = g.textAlign
  g.textAlign = 'left'
  let cxp = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x
  ;[...text].forEach((ch, i) => { g.fillText(ch, cxp, y); cxp += widths[i] + spacing })
  g.textAlign = align
}

/** One line, shrinking the font until it fits. */
function fitLine(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, min: number, weight: string, family: string) {
  let s = size
  do { g.font = `${weight} ${s}px ${family}`; s -= 2 } while (g.measureText(text).width > max && s >= min)
  g.fillText(text, x, y, max)
}

/** Wraps into at most `maxLines` lines of roughly equal width (no lonely last word). */
function balance(g: CanvasRenderingContext2D, text: string, max: number, font: string, maxLines: number): string[] {
  g.font = font
  const words = text.split(' ')
  const greedy = (limit: number) => {
    const lines: string[] = []; let line = ''
    for (const w of words) {
      const t = line ? `${line} ${w}` : w
      if (g.measureText(t).width > limit && line) { lines.push(line); line = w } else line = t
    }
    lines.push(line)
    return lines
  }
  const base = greedy(max)
  if (base.length === 1) return base
  // shrink the width as long as the line count stays the same → more even lines
  let lo = max * 0.4, hi = max
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (greedy(mid).length > base.length) lo = mid; else hi = mid }
  const out = greedy(hi)
  return out.length > maxLines ? [...out.slice(0, maxLines - 1), out.slice(maxLines - 1).join(' ')] : out
}

/** Latverian octagram sigil in a ring. */
function sigil(g: CanvasRenderingContext2D, x: number, y: number, r: number, metal: string, accent: string) {
  g.save(); g.translate(x, y)
  g.strokeStyle = metal; g.lineWidth = 2; ring(g, 0, 0, r)
  g.fillStyle = accent; g.shadowColor = accent; g.shadowBlur = 12
  g.beginPath()
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 - Math.PI / 2
    const rad = i % 2 ? r * 0.32 : r * 0.78
    const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad
    if (i) g.lineTo(px, py); else g.moveTo(px, py)
  }
  g.closePath(); g.fill(); g.restore()
}

/** Wax seal with a scalloped edge and the sigil pressed in. */
function seal(g: CanvasRenderingContext2D, x: number, y: number, r: number, C: DecreeColors) {
  g.save(); g.translate(x, y)
  g.beginPath()
  for (let i = 0; i <= 72; i++) {
    const ang = (i / 72) * Math.PI * 2
    const rad = r + Math.sin(i * 1.7) * 3 + (i % 6 === 0 ? 4 : 0)
    const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad
    if (i) g.lineTo(px, py); else g.moveTo(px, py)
  }
  const fill = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r)
  fill.addColorStop(0, withAlpha(C.accent, 0.55)); fill.addColorStop(0.35, C.seal); fill.addColorStop(1, C.bgOuter)
  g.fillStyle = fill; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 18; g.fill(); g.shadowBlur = 0
  g.strokeStyle = withAlpha(C.metal, 0.8); g.lineWidth = 2; ring(g, 0, 0, r * 0.74)
  g.restore()
  sigil(g, x, y, r * 0.58, C.metal, C.metal)
}

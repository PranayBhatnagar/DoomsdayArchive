export const PHASE_COLORS: Record<number, string> = {
  1: '#3dff9a', 2: '#4fd1ff', 3: '#f0cf6a', 4: '#c38bff', 5: '#ff8a4f', 6: '#ff4f7b',
}
export const phaseColor = (p: number | string | null | undefined) => PHASE_COLORS[Number(p)] ?? '#3dff9a'

export function runtime(min: number | null | undefined) {
  if (!min) return '—'
  const h = Math.floor(min / 60), m = min % 60
  return h ? `${h}h ${m.toString().padStart(2, '0')}m` : `${m}m`
}

export function hours(min: number) { return `${Math.round(min / 6) / 10}h` }

export const mediaLabel = (m: string) => ({ MOVIE: 'Film', SERIES: 'Series', SPECIAL: 'Special' } as Record<string, string>)[m] ?? m

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(undefined, opts)
}

export const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0')

export function asArray<T = unknown>(v: unknown): T[] { return Array.isArray(v) ? (v as T[]) : [] }
export function asString(v: unknown): string { return typeof v === 'string' ? v : v == null ? '' : String(v) }

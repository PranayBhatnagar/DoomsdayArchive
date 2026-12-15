import { useEffect, useState } from 'react'
import { useApi } from '../lib/api'

// Avengers: Doomsday India release (midnight IST), used if the archive has no countdown target.
export const DEFAULT_DOOMSDAY = '2026-12-17T00:00:00+05:30'

export function useDoomTarget(): number {
  const { data } = useApi<{ countdownTarget?: string | null }>('/doom')
  const iso = data?.countdownTarget || DEFAULT_DOOMSDAY
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : Date.parse(DEFAULT_DOOMSDAY)
}

export function useCountdown(target: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const ms = Math.max(0, target - now)
  return { ms, done: ms === 0, d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60 }
}

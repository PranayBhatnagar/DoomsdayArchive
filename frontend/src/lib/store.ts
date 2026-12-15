import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from './api'

function newDeviceId() {
  const a = new Uint8Array(12)
  crypto.getRandomValues(a)
  return 'ltv_' + Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 20)
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline'

interface ArchiveState {
  deviceId: string
  watched: string[]
  /** When the local ledger last changed (ms). Decides which copy wins on sync. */
  changedAt: number
  order: 'story' | 'release'
  sound: boolean
  runes: boolean
  sync: SyncState
  toggle: (slug: string) => void
  setMany: (slugs: string[], on: boolean) => void
  /** Replace the whole ledger (used by Undo after a bulk change). */
  setWatched: (slugs: string[]) => void
  setOrder: (o: 'story' | 'release') => void
  setSound: (v: boolean) => void
  setRunes: (v: boolean) => void
  pull: () => Promise<void>
  adopt: (deviceId: string) => Promise<void>
}

let pushTimer: number | undefined
let pushPending = false

export const useArchive = create<ArchiveState>()(
  persist(
    (set, get) => {
      const push = () => {
        window.clearTimeout(pushTimer)
        pushPending = true
        pushTimer = window.setTimeout(async () => {
          pushPending = false
          set({ sync: 'syncing' })
          try {
            await api.put(`/progress/${get().deviceId}`, { watched: get().watched })
            set({ sync: 'synced' })
          } catch {
            pushPending = true // retried on the next change or when the page is hidden
            set({ sync: 'offline' })
          }
        }, 1500) // coalesce bursts (e.g. swiping through cards) into one sync
      }
      const changed = (watched: string[]) => { set({ watched, changedAt: Date.now() }); push() }
      return {
        deviceId: newDeviceId(),
        watched: [],
        changedAt: 0,
        order: 'story',
        sound: false,
        runes: true,
        sync: 'idle',
        toggle: (slug) => {
          const w = get().watched
          changed(w.includes(slug) ? w.filter((s) => s !== slug) : [...w, slug])
        },
        setMany: (slugs, on) => {
          const w = new Set(get().watched)
          slugs.forEach((s) => (on ? w.add(s) : w.delete(s)))
          changed([...w])
        },
        setWatched: (slugs) => changed([...new Set(slugs)]),
        setOrder: (order) => set({ order }),
        setSound: (sound) => set({ sound }),
        setRunes: (runes) => set({ runes }),
        pull: async () => {
          try {
            const remote = await api.get<{ watched: string[]; updated: number | null }>(`/progress/${get().deviceId}`)
            const local = get()
            if (remote.updated && remote.updated * 1000 > local.changedAt) {
              // The archive has the newer ledger (e.g. edited on another device): take it as-is,
              // so un-ticks made elsewhere are respected rather than merged back in.
              set({ watched: remote.watched, changedAt: remote.updated * 1000, sync: 'synced' })
            } else if (!sameSet(local.watched, remote.watched)) {
              push() // this device changed last: send it up
            } else set({ sync: 'synced' })
          } catch {
            set({ sync: 'offline' })
          }
        },
        adopt: async (deviceId) => {
          // Joining another device's ledger: combine both lists, then save under the shared key.
          const mine = get().watched
          set({ deviceId })
          try {
            const remote = await api.get<{ watched: string[] }>(`/progress/${deviceId}`)
            changed([...new Set([...mine, ...remote.watched])])
          } catch {
            set({ sync: 'offline' })
          }
        },
      }
    },
    { name: 'doomsday-archive', partialize: (s) => ({ deviceId: s.deviceId, watched: s.watched, changedAt: s.changedAt, order: s.order, sound: s.sound, runes: s.runes }) },
  ),
)

function sameSet(a: string[], b: string[]) {
  if (a.length !== b.length) return false
  const s = new Set(a)
  return b.every((x) => s.has(x))
}

// If the tab is hidden or closed with a sync still waiting, send it now (keepalive survives unload).
if (typeof document !== 'undefined') {
  const flush = () => {
    if (!pushPending) return
    window.clearTimeout(pushTimer)
    pushPending = false
    const { deviceId, watched } = useArchive.getState()
    void fetch(`/api/progress/${deviceId}`, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ watched }) }).catch(() => { pushPending = true })
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() })
  window.addEventListener('pagehide', flush)
}

export const useIsWatched = (slug: string) => useArchive((s) => s.watched.includes(slug))

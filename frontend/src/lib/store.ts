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
  order: 'story' | 'release'
  sound: boolean
  runes: boolean
  sync: SyncState
  toggle: (slug: string) => void
  setMany: (slugs: string[], on: boolean) => void
  setOrder: (o: 'story' | 'release') => void
  setSound: (v: boolean) => void
  setRunes: (v: boolean) => void
  pull: () => Promise<void>
  adopt: (deviceId: string) => Promise<void>
}

let pushTimer: number | undefined

export const useArchive = create<ArchiveState>()(
  persist(
    (set, get) => {
      const push = () => {
        window.clearTimeout(pushTimer)
        pushTimer = window.setTimeout(async () => {
          set({ sync: 'syncing' })
          try {
            await api.put(`/progress/${get().deviceId}`, { watched: get().watched })
            set({ sync: 'synced' })
          } catch {
            set({ sync: 'offline' })
          }
        }, 600)
      }
      return {
        deviceId: newDeviceId(),
        watched: [],
        order: 'story',
        sound: false,
        runes: true,
        sync: 'idle',
        toggle: (slug) => {
          const w = get().watched
          set({ watched: w.includes(slug) ? w.filter((s) => s !== slug) : [...w, slug] })
          push()
        },
        setMany: (slugs, on) => {
          const w = new Set(get().watched)
          slugs.forEach((s) => (on ? w.add(s) : w.delete(s)))
          set({ watched: [...w] })
          push()
        },
        setOrder: (order) => set({ order }),
        setSound: (sound) => set({ sound }),
        setRunes: (runes) => set({ runes }),
        pull: async () => {
          try {
            const remote = await api.get<{ watched: string[]; updated: number | null }>(`/progress/${get().deviceId}`)
            if (remote.updated) {
              // Merge: anything watched on either side stays watched.
              const merged = [...new Set([...get().watched, ...remote.watched])]
              set({ watched: merged, sync: 'synced' })
              if (merged.length !== remote.watched.length) push()
            } else if (get().watched.length) push()
            else set({ sync: 'synced' })
          } catch {
            set({ sync: 'offline' })
          }
        },
        adopt: async (deviceId) => {
          set({ deviceId })
          await get().pull()
        },
      }
    },
    { name: 'doomsday-archive', partialize: (s) => ({ deviceId: s.deviceId, watched: s.watched, order: s.order, sound: s.sound, runes: s.runes }) },
  ),
)

export const useIsWatched = (slug: string) => useArchive((s) => s.watched.includes(slug))

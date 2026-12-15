import { useEffect, useState } from 'react'

const cache = new Map<string, Promise<unknown>>()

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) {
    let msg = res.statusText
    try { msg = (await res.json()).detail ?? msg } catch { /* not json */ }
    throw new ApiError(res.status, typeof msg === 'string' ? msg : JSON.stringify(msg))
  }
  return res.json() as Promise<T>
}

export const api = {
  get<T>(path: string): Promise<T> {
    if (!cache.has(path)) {
      const p = request<T>(path).catch((e) => { cache.delete(path); throw e })
      cache.set(path, p)
    }
    return cache.get(path) as Promise<T>
  },
  post<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, { method: 'POST', body: JSON.stringify(body) })
  },
  put<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, { method: 'PUT', body: JSON.stringify(body) })
  },
}

export interface Resource<T> { data: T | undefined; error: Error | undefined; loading: boolean }

/** Fetch-and-cache hook. Path `null` skips the request. */
export function useApi<T>(path: string | null): Resource<T> {
  const [state, setState] = useState<Resource<T>>({ data: undefined, error: undefined, loading: !!path })
  useEffect(() => {
    if (!path) return
    let live = true
    setState((s) => ({ data: s.data, error: undefined, loading: true }))
    api.get<T>(path).then(
      (data) => live && setState({ data, error: undefined, loading: false }),
      (error: Error) => live && setState({ data: undefined, error, loading: false }),
    )
    return () => { live = false }
  }, [path])
  return state
}

export function prefetch(path: string) { void api.get(path).catch(() => {}) }

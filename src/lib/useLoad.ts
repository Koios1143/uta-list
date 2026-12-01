import { useCallback, useEffect, useState } from 'react'

export type Load<T> =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; data: T }

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): [Load<T>, () => void] {
  const [load, setLoad] = useState<Load<T>>({ state: 'loading' })
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let alive = true
    fn().then(
      (data) => alive && setLoad({ state: 'ready', data }),
      (e: unknown) => alive && setLoad({ state: 'error', message: String((e as Error).message ?? e) }),
    )
    return () => {
      alive = false
    }
  }, [...deps, nonce])

  return [load, useCallback(() => setNonce((n) => n + 1), [])]
}

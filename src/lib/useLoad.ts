import { useCallback, useEffect, useState } from 'react'

export type Load<T> =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; data: T }

const sameDeps = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]))

// deps 改變時立刻回到 loading，不顯示上一組 deps 的結果；reload() 則保留目前資料直到新結果回來。
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): [Load<T>, () => void] {
  const [result, setResult] = useState<{ deps: unknown[]; load: Load<T> } | null>(null)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let alive = true
    fn().then(
      (data) => alive && setResult({ deps, load: { state: 'ready', data } }),
      (e: unknown) => alive && setResult({ deps, load: { state: 'error', message: String((e as Error).message ?? e) } }),
    )
    return () => {
      alive = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- deps 由呼叫端傳入
  }, [...deps, nonce])

  const load: Load<T> = result && sameDeps(result.deps, deps) ? result.load : { state: 'loading' }
  return [load, useCallback(() => setNonce((n) => n + 1), [])]
}

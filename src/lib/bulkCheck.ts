import { useSyncExternalStore } from 'react'
import { autoCheckAvailability } from './karaokeAvailability'

export interface BulkSong {
  id: string
  title: string
  artist: string
  // 已有標記的機台：官網找不到這首歌時保留原本的標記，不改成未確認。
  marked: number[]
  // 只寫入這些機台；省略則依官網結果更新全部機台。
  machineIds?: number[]
}

export type BulkState =
  | { state: 'idle' }
  | { state: 'running'; done: number; total: number; current: string; failed: string[] }
  | { state: 'finished'; updated: number; total: number; failed: string[]; stopped: boolean }

// 一首一首查，中間留間隔，避免短時間內對官網送出大量請求。
const GAP_MS = 1500

let state: BulkState = { state: 'idle' }
let stopRequested = false
const listeners = new Set<() => void>()

function set(next: BulkState) {
  state = next
  listeners.forEach((l) => l())
}

// 放在模組層級：在 app 內切換頁面時繼續執行。
export async function runBulkCheck(songs: BulkSong[]) {
  if (state.state === 'running') return
  stopRequested = false
  const failed: string[] = []
  let updated = 0
  for (const [i, song] of songs.entries()) {
    if (stopRequested) break
    set({ state: 'running', done: i, total: songs.length, current: song.title, failed: [...failed] })
    try {
      const { lookup } = await autoCheckAvailability(song, { fresh: true, keepMarked: song.marked, machineIds: song.machineIds })
      if (lookup.dam.status === 'error' || lookup.joysound.status === 'error') failed.push(song.title)
      else updated++
    } catch {
      failed.push(song.title)
    }
    if (i < songs.length - 1 && !stopRequested) await new Promise((r) => setTimeout(r, GAP_MS))
  }
  set({ state: 'finished', updated, total: songs.length, failed, stopped: stopRequested })
}

export function stopBulkCheck() {
  stopRequested = true
}

export function dismissBulkCheck() {
  if (state.state === 'finished') set({ state: 'idle' })
}

export function useBulkCheck(): BulkState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

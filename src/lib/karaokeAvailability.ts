import { setAvailabilityMany } from '../api'
import type { AvailabilityStatus, Brand, Machine } from '../types'
import { statusesFor, type BrandLookup, type KaraokeLookup } from './karaoke'
import { supabase } from './supabase'

async function lookupKaraoke(title: string, artist: string): Promise<KaraokeLookup> {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(`/api/karaoke?${new URLSearchParams({ title, artist })}`, {
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
  })
  const body = (await res.json().catch(() => null)) as (KaraokeLookup & { error?: string }) | null
  if (!res.ok || !body) throw new Error(body?.error ?? `收錄查詢失敗 (${res.status})`)
  return body
}

export interface AutoCheck {
  lookup: KaraokeLookup
  statuses: Map<number, AvailabilityStatus>
}

const running = new Map<string, Promise<AutoCheck>>()

// 同一首歌同時從清單頁與歌曲頁觸發時只查一次。
export function autoCheckAvailability(song: { id: string; title: string; artist: string }): Promise<AutoCheck> {
  const pending = running.get(song.id)
  if (pending) return pending
  const run = (async () => {
    const [lookup, { data: machines, error }] = await Promise.all([
      lookupKaraoke(song.title, song.artist),
      supabase.from('machines').select('*'),
    ])
    if (error) throw new Error(error.message)
    const statuses = statusesFor(machines as Machine[], lookup)
    await setAvailabilityMany(song.id, statuses)
    return { lookup, statuses }
  })().finally(() => running.delete(song.id))
  running.set(song.id, run)
  return run
}

export function describeLookup(brand: Brand, r: BrandLookup): string {
  const name = brand === 'dam' ? 'DAM' : 'JOYSOUND'
  if (r.status === 'found') return `${name} 官網有這首歌`
  if (r.status === 'not_found') return `${name} 官網找不到這首歌`
  return `${name} 查詢失敗：${r.message}`
}

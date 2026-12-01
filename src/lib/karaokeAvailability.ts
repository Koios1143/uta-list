import { setAvailabilityMany } from '../api'
import type { AvailabilityStatus, Brand, Machine } from '../types'
import { statusesFor, type BrandLookup, type KaraokeLookup } from './karaoke'
import { supabase } from './supabase'

async function lookupKaraoke(title: string, artist: string, fresh: boolean): Promise<KaraokeLookup> {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(`/api/karaoke?${new URLSearchParams({ title, artist, ...(fresh ? { fresh: '1' } : {}) })}`, {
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
// brands：只寫入這些品牌的結果，例如只補查上次失敗的 JOYSOUND，不動 DAM 已有的標記。
export function autoCheckAvailability(
  song: { id: string; title: string; artist: string },
  brands: Brand[] = ['dam', 'joysound'],
  { fresh = false } = {},
): Promise<AutoCheck> {
  const pending = running.get(song.id)
  if (pending) return pending
  const run = (async () => {
    const [lookup, { data: machines, error }] = await Promise.all([
      lookupKaraoke(song.title, song.artist, fresh),
      supabase.from('machines').select('*'),
    ])
    if (error) throw new Error(error.message)
    const statuses = statusesFor((machines as Machine[]).filter((m) => brands.includes(m.brand)), lookup)
    await setAvailabilityMany(song.id, statuses)
    return { lookup, statuses }
  })().finally(() => running.delete(song.id))
  running.set(song.id, run)
  return run
}

export function describeLookup(brand: Brand, r: BrandLookup): string {
  const name = brand === 'dam' ? 'DAM' : 'JOYSOUND'
  if (r.status === 'found') return `${name} 官網有這首歌`
  if (r.status === 'not_found') {
    return r.candidates
      ? `${name} 官網搜尋到 ${r.candidates} 筆，但歌名或歌手對不上`
      : `${name} 官網搜尋沒有任何結果`
  }
  return `${name} 查詢失敗：${r.message}`
}

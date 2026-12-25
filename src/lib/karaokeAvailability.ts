import { setAvailabilityMany } from '../api'
import { BRAND_LABEL, type AvailabilityStatus, type Brand, type Machine } from '../types'
import { msg } from './i18n'
import { statusesFor, type BrandLookup, type KaraokeLookup } from './karaoke'
import { supabase } from './supabase'

async function lookupKaraoke(title: string, artist: string, fresh: boolean): Promise<KaraokeLookup> {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(`/api/karaoke?${new URLSearchParams({ title, artist, ...(fresh ? { fresh: '1' } : {}) })}`, {
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
  })
  const body = (await res.json().catch(() => null)) as (KaraokeLookup & { error?: string }) | null
  if (res.status === 401) throw new Error(msg.signInAgain)
  if (!res.ok || !body) throw new Error([msg.availabilityFailed(res.status), body?.error].filter(Boolean).join(' '))
  return body
}

export interface AutoCheck {
  lookup: KaraokeLookup
  statuses: Map<number, AvailabilityStatus>
}

const running = new Map<string, Promise<AutoCheck>>()

// 同一首歌同時從清單頁與歌曲頁觸發時只查一次。
// machineIds：只寫入這些機台，例如只補上還沒有紀錄的機台，不動已有的標記。
// keepMarked：官網找不到這首歌時，這些機台保留原本的標記，不改成未確認。
export function autoCheckAvailability(
  song: { id: string; title: string; artist: string },
  { machineIds, fresh = false, keepMarked = [] }: { machineIds?: number[]; fresh?: boolean; keepMarked?: number[] } = {},
): Promise<AutoCheck> {
  const pending = running.get(song.id)
  if (pending) return pending
  const run = (async () => {
    const [lookup, { data: machines, error }] = await Promise.all([
      lookupKaraoke(song.title, song.artist, fresh),
      supabase.from('machines').select('*'),
    ])
    if (error) throw new Error(error.message)
    const statuses = statusesFor((machines as Machine[]).filter((m) => !machineIds || machineIds.includes(m.id)), lookup)
    for (const [id, status] of statuses) if (status === 'unknown' && keepMarked.includes(id)) statuses.delete(id)
    await setAvailabilityMany(song.id, statuses)
    return { lookup, statuses }
  })().finally(() => running.delete(song.id))
  running.set(song.id, run)
  return run
}

export function describeLookup(brand: Brand, r: BrandLookup): string {
  const name = BRAND_LABEL[brand]
  if (r.status === 'found') return msg.lookupFound(name)
  if (r.status === 'not_found') {
    return r.candidates ? msg.lookupMismatch(name, r.candidates) : msg.lookupEmpty(name)
  }
  return msg.lookupError(name, r.message)
}

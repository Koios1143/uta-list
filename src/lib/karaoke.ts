// /api/karaoke 的回應格式與收錄狀態對應規則，前端與 Cloudflare Pages Function 共用。
import type { AvailabilityStatus, Machine } from '../types'
import { normalize } from './normalize'

export type BrandLookup =
  | { status: 'found'; url: string; title: string; artist: string; models: string[] }
  // candidates：官網搜尋結果的筆數。0 代表頁面沒有任何結果（可能被擋），>0 代表有結果但名稱對不上。
  | { status: 'not_found'; candidates: number; debug?: string }
  | { status: 'error'; message: string }

export interface KaraokeLookup {
  dam: BrandLookup
  joysound: BrandLookup
}

// 我們的機種名稱 → 官方查詢結果裡的機種名稱。
// DAM 官方查詢不區分 Ai R 與 STADIUM STAGE，分別沿用 Ai 與 STADIUM 的結果。
const OFFICIAL_NAME: Record<string, string> = {
  'LIVEDAM WAO!': 'LIVE DAM WAO!',
  'LIVEDAM Ai R': 'LIVE DAM Ai',
  'LIVEDAM Ai': 'LIVE DAM Ai',
  'LIVEDAM STADIUM STAGE': 'LIVE DAM STADIUM',
  'LIVEDAM STADIUM': 'LIVE DAM STADIUM',
  'JOYSOUND MAXGO': 'JOYSOUND MAX GO',
  'JOYSOUND MAXII': 'JOYSOUND MAX2',
}

// 找到歌：機種清單有的記「有」，沒有的記「無」。找不到歌記「未確認」。查詢出錯則不寫，下次再查。
export function statusesFor(machines: Machine[], lookup: KaraokeLookup): Map<number, AvailabilityStatus> {
  const result = new Map<number, AvailabilityStatus>()
  for (const m of machines) {
    const brand: BrandLookup = lookup[m.brand]
    if (brand.status === 'error') continue
    if (brand.status === 'not_found') {
      result.set(m.id, 'unknown')
      continue
    }
    const official = normalize(OFFICIAL_NAME[m.name] ?? m.name)
    result.set(m.id, brand.models.some((name) => normalize(name) === official) ? 'yes' : 'no')
  }
  return result
}

// 從 DAM 與 JOYSOUND 官方查詢網站取得一首歌的收錄機種。兩者都不是公開 API，網站改版時這裡需要跟著改。
import type { BrandLookup } from '../../src/lib/karaoke'
import { normalize } from '../../src/lib/normalize'

const HEADERS = { 'User-Agent': 'uta-list (personal karaoke song list)', Accept: 'text/html,application/json', 'Accept-Language': 'ja' }
const TIMEOUT_MS = 10_000

// 「Song (TV Size)」「Song（feat. X）」之類的括號後綴不影響比對。
const base = (s: string) => normalize(s.replace(/\s*[(（[［【].*?[)）\]］】]\s*$/, ''))

export function sameSong(candidate: { title: string; artist: string }, title: string, artist: string) {
  const titleOk = normalize(candidate.title) === normalize(title) || base(candidate.title) === base(title)
  const a = normalize(candidate.artist)
  const b = normalize(artist)
  return titleOk && (!b || a === b || a.includes(b) || b.includes(a))
}

async function guard(run: () => Promise<BrandLookup>): Promise<BrandLookup> {
  try {
    return await run()
  } catch (e) {
    return { status: 'error', message: (e as Error).message }
  }
}

// DAM：官方查詢頁使用的 JSON API，authKey 是頁面 script 裡公開的值。
const DAM_API = 'https://www.clubdam.com/dkwebsys/search-api/'
const DAM_AUTH = { compId: '1', authKey: '2/Qb9R@8s*' }

interface DamResponse<T> {
  result?: { statusCode?: string; message?: string }
  data?: unknown
  list?: T[]
}

async function damCall<T>(api: string, body: Record<string, unknown>): Promise<DamResponse<T>> {
  const res = await fetch(DAM_API + api, {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({ modelTypeCode: '1', ...body, ...DAM_AUTH }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`DAM 查詢失敗 (${res.status})`)
  const json = (await res.json()) as DamResponse<T>
  // 查無資料時 statusCode 不是 0000，但不算錯誤。
  return json
}

export function lookupDam(title: string, artist: string): Promise<BrandLookup> {
  return guard(async () => {
    const search = await damCall<{ requestNo: string; title: string; artist: string }>('SearchMusicByKeywordApi', {
      serialNo: 'BA000001',
      keyword: title,
      contentsCode: null,
      serviceCode: null,
      sort: '2',
      dispCount: '100',
      pageNo: '1',
    })
    const candidates = search.list ?? []
    const hit = candidates.find((s) => sameSong(s, title, artist))
    if (!hit) return { status: 'not_found', candidates: candidates.length }

    const detail = await damCall<{ kModelMusicInfoList?: { eachModelMusicInfoList?: { karaokeModelName: string }[] }[] }>(
      'GetMusicDetailInfoApi',
      { requestNo: hit.requestNo },
    )
    const models = new Set<string>()
    for (const item of detail.list ?? [])
      for (const group of item.kModelMusicInfoList ?? [])
        for (const m of group.eachModelMusicInfoList ?? []) models.add(m.karaokeModelName)
    return {
      status: 'found',
      url: `https://www.clubdam.com/karaokesearch/songleaf.html?requestNo=${encodeURIComponent(hit.requestNo)}`,
      title: hit.title,
      artist: hit.artist,
      models: [...models],
    }
  })
}

// JOYSOUND：公開的搜尋頁與歌曲頁（Next.js），資料在頁面內嵌的 self.__next_f 區塊裡。
const JOY = 'https://www.joysound.com'

async function joyPayload(path: string): Promise<string> {
  const res = await fetch(JOY + path, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new Error(`JOYSOUND 查詢失敗 (${res.status})`)
  const html = await res.text()
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1]) as string)
  if (!chunks.length) throw new Error('JOYSOUND 頁面格式改變，無法解析')
  return chunks.join('')
}

export function parseJoySearch(payload: string) {
  return [...payload.matchAll(/"naviGroupId":"(\d+)","songName":"((?:[^"\\]|\\.)*)","artistId":"\d*","artistName":"((?:[^"\\]|\\.)*)"/g)].map(
    (m) => ({ id: m[1], title: JSON.parse(`"${m[2]}"`) as string, artist: JSON.parse(`"${m[3]}"`) as string }),
  )
}

// 歌曲頁每個版本（一般、本人映像、ガイドボーカル…）各有一組機種標籤，任一版本有收錄就算有。
export function parseJoyModels(payload: string): string[] {
  const models = new Set<string>()
  for (const badges of payload.matchAll(/"badgesProps":\[(.*?)\]/g))
    for (const m of badges[1].matchAll(/"children":"(JOYSOUND [^"]+)"/g)) models.add(m[1])
  return [...models]
}

export function lookupJoysound(title: string, artist: string): Promise<BrandLookup> {
  return guard(async () => {
    const search = await joyPayload(`/web/search/cross?${new URLSearchParams({ match: '1', keyword: title })}`)
    const candidates = parseJoySearch(search)
    const hit = candidates.find((s) => sameSong(s, title, artist))
    if (!hit) return { status: 'not_found', candidates: candidates.length }
    const models = parseJoyModels(await joyPayload(`/web/search/song/${hit.id}`))
    return { status: 'found', url: `${JOY}/web/search/song/${hit.id}`, title: hit.title, artist: hit.artist, models }
  })
}

// 從 DAM 與 JOYSOUND 官方查詢網站取得一首歌的收錄機種。兩者都不是公開 API，網站改版時這裡需要跟著改。
import type { BrandLookup } from '../../src/lib/karaoke'
import { normalize } from '../../src/lib/normalize'

const HEADERS = { 'User-Agent': 'uta-list (personal karaoke song list)', Accept: 'text/html,application/json', 'Accept-Language': 'ja' }
const TIMEOUT_MS = 10_000

// 「Song (TV Size)」「Song（feat. X）」之類的括號後綴不影響比對。
const base = (s: string) => normalize(s.replace(/\s*[(（[［【].*?[)）\]］】]\s*$/, ''))

function sameArtist(candidate: string, artist: string) {
  const a = normalize(candidate)
  const b = normalize(artist)
  return !b || a === b || a.includes(b) || b.includes(a)
}

// 歌名完全相同的優先；沒有才接受只差括號後綴的版本。
// 例如「ブルーバード」要選原曲，不能選排在前面的「ブルーバード(TV Size)」。
export function bestMatch<T extends { title: string; artist: string }>(candidates: T[], title: string, artist: string): T | undefined {
  const mine = candidates.filter((c) => sameArtist(c.artist, artist))
  return mine.find((c) => normalize(c.title) === normalize(title)) ?? mine.find((c) => base(c.title) === base(title))
}

// 錯誤訊息用英文技術說明，前端會依介面語言加上「DAM 查詢失敗：」之類的開頭。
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
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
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
    const hit = bestMatch(candidates, title, artist)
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
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1]) as string)
  if (!chunks.length) throw new Error('Unexpected page format')
  return chunks.join('')
}

// 頁面資料裡的歌曲與歌手是扁平的 JSON 物件，但欄位順序依頁面而異（搜尋頁與歌手頁就不同），所以整個物件解析再取欄位。
function flatObjects(payload: string, key: string): Record<string, unknown>[] {
  const objects: Record<string, unknown>[] = []
  for (const m of payload.matchAll(new RegExp(`\\{[^{}]*"${key}":[^{}]*\\}`, 'g'))) {
    try {
      objects.push(JSON.parse(m[0]) as Record<string, unknown>)
    } catch {
      // 不是完整的物件（例如字串裡剛好有大括號），略過
    }
  }
  return objects
}

const text = (v: unknown) => (typeof v === 'string' ? v : '')

export function parseJoySongs(payload: string): { id: string; title: string; artist: string }[] {
  const songs = new Map<string, { id: string; title: string; artist: string }>()
  for (const o of flatObjects(payload, 'naviGroupId')) {
    const id = text(o.naviGroupId)
    if (id && text(o.songName) && !songs.has(id)) songs.set(id, { id, title: text(o.songName), artist: text(o.artistName) })
  }
  return [...songs.values()]
}

export function parseJoyArtists(payload: string): { id: string; name: string }[] {
  const artists = new Map<string, { id: string; name: string }>()
  for (const o of flatObjects(payload, 'artistId')) {
    const id = text(o.artistId)
    if (id && text(o.artistName) && !artists.has(id)) artists.set(id, { id, name: text(o.artistName) })
  }
  return [...artists.values()]
}

// 歌曲頁每個版本（一般、本人映像、ガイドボーカル…）各有一組機種標籤，任一版本有收錄就算有。
// 家用版（Nintendo Switch 等）另有一組標籤，名稱不以 JOYSOUND 開頭，所以比對整個名稱裡有沒有 JOYSOUND。
export function parseJoyModels(payload: string): string[] {
  const models = new Set<string>()
  for (const badges of payload.matchAll(/"badgesProps":\[(.*?)\]/g))
    for (const m of badges[1].matchAll(/"children":"([^"]*JOYSOUND[^"]*)"/g)) models.add(m[1])
  return [...models]
}

export function lookupJoysound(title: string, artist: string): Promise<BrandLookup> {
  return guard(async () => {
    // 1. 用歌名搜尋：第一頁只有約 10 首，同名歌很多時（例如「レンズ」）目標可能不在裡面。
    const pool = parseJoySongs(await joyPayload(`/web/search/cross?${new URLSearchParams({ match: '1', keyword: title })}`))
    let hit = bestMatch(pool, title, artist)
    const exact = () => !!hit && normalize(hit.title) === normalize(title)

    // 2. 改從歌手頁找：搜尋名稱完全相符的歌手，依新到舊翻頁。
    // 只找到「(TV Size)」之類的版本時也繼續翻，原曲通常比較舊、在後面的頁。
    if (!exact() && artist) {
      const artists = parseJoyArtists(await joyPayload(`/web/search/artist?${new URLSearchParams({ keyword: artist, match: '1' })}`))
      const found = artists.find((a) => normalize(a.name) === normalize(artist))
      const seen = new Set(pool.map((s) => s.id))
      for (let page = 1; found && !exact() && page <= 4; page++) {
        const params = new URLSearchParams({ sortOrder: 'new', orderBy: 'desc', page: String(page) })
        const fresh = parseJoySongs(await joyPayload(`/web/search/artist/${found.id}?${params}`)).filter((s) => !seen.has(s.id))
        if (!fresh.length) break
        fresh.forEach((s) => seen.add(s.id))
        pool.push(...fresh)
        hit = bestMatch(pool, title, artist)
      }
    }
    const candidates = pool.length

    if (!hit) return { status: 'not_found', candidates }
    const models = parseJoyModels(await joyPayload(`/web/search/song/${hit.id}`))
    return { status: 'found', url: `${JOY}/web/search/song/${hit.id}`, title: hit.title, artist: hit.artist, models }
  })
}

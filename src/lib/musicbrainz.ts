// MusicBrainz（https://musicbrainz.org）+ Cover Art Archive：Apple 無法使用或找不到時的第二來源。
// 免 API key、允許 CORS；限制每秒 1 次查詢，忙碌時回 503，所以所有查詢排隊並在 503 時重試。

import type { BrowseKind } from './browse'
import { cached, DAY } from './cache'
import { msg } from './i18n'
import { normalize } from './normalize'
import { yearOf, type Track } from './track'

interface Credit {
  name: string
  joinphrase?: string
  artist: { id: string; name: string }
}

interface RawRelease {
  id: string
  title: string
  status?: string
  date?: string
  'release-group'?: { id: string; title: string; 'primary-type'?: string; 'secondary-types'?: string[] }
  media?: { format?: string; position?: number; track?: { number: string }[] }[]
}

interface RawRecording {
  id: string
  title: string
  length?: number | null
  video?: boolean
  disambiguation?: string
  'artist-credit'?: Credit[]
  'first-release-date'?: string
  releases?: RawRelease[]
}

interface RawReleaseDetail extends RawRelease {
  'artist-credit'?: Credit[]
  media: {
    position: number
    tracks: {
      position: number
      title: string
      length?: number | null
      'artist-credit'?: Credit[]
      recording: { id: string; video?: boolean; disambiguation?: string }
    }[]
  }[]
}

const API = 'https://musicbrainz.org/ws/2/'
const GAP_MS = 1100
const VARIANT = /live|ライブ|remix|instrumental|acoustic|ver\.|version|karaoke|カラオケ|off vocal|sped up|anime edit|tv size|first take/i

let queue: Promise<void> = Promise.resolve()
let nextAt = 0

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// 排隊取得一個查詢時段，讓兩次查詢至少相隔 1.1 秒。
function slot(signal?: AbortSignal): Promise<void> {
  const turn = queue.then(async () => {
    if (signal?.aborted) return
    const wait = nextAt - Date.now()
    if (wait > 0) await sleep(wait)
    nextAt = Date.now() + GAP_MS
  })
  queue = turn
  return turn.then(() => signal?.throwIfAborted())
}

const urlOf = (path: string, params: Record<string, string>) => `${API}${path}?${new URLSearchParams({ ...params, fmt: 'json' })}`

async function request<T>(url: string, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    await slot(signal)
    const res = await fetch(url, { signal })
    if (res.ok) return (await res.json()) as T
    if (res.status !== 503 || attempt === 3) {
      throw new Error(res.status === 503 ? msg.musicBrainzBusy : msg.musicBrainzFailed(res.status))
    }
    await sleep(1000 * (Number(res.headers.get('retry-after')) || 1 + attempt))
  }
}

function get<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const url = urlOf(path, params)
  return cached(url, (path.startsWith('release/') ? 7 : 1) * DAY, () => request<T>(url, signal))
}

const quote = (s: string) => `"${s.replace(/["\\]/g, '\\$&')}"`
const creditName = (credits: Credit[] = []) => credits.map((c) => c.name + (c.joinphrase ?? '')).join('')
const coverUrl = (releaseGroupId: string | undefined) =>
  releaseGroupId ? `https://coverartarchive.org/release-group/${releaseGroupId}/front-500` : null

// 代表版本：正式發行、非 Live／合輯等次要類型、最早發行的那張。
function mainRelease(releases: RawRelease[] = []): RawRelease | undefined {
  const score = (r: RawRelease) =>
    (r.status === 'Official' ? 0 : 2) + (r['release-group']?.['secondary-types']?.length ? 1 : 0)
  return [...releases].sort((a, b) => score(a) - score(b) || (a.date || '9').localeCompare(b.date || '9'))[0]
}

function fromRecording(r: RawRecording): Track {
  const release = mainRelease(r.releases)
  const releaseDate = r['first-release-date'] ?? release?.date ?? ''
  return {
    key: `musicbrainz:${r.id}`,
    source: 'musicbrainz',
    itunesId: null,
    title: r.title,
    artist: creditName(r['artist-credit']),
    album: release?.['release-group']?.title ?? release?.title ?? '',
    releaseDate,
    releaseYear: yearOf(releaseDate),
    discNumber: 1,
    trackNumber: 0,
    artworkUrl: coverUrl(release?.['release-group']?.id),
    previewUrl: null,
    durationSec: r.length ? Math.round(r.length / 1000) : null,
  }
}

const isVariant = (r: RawRecording) => r.video === true || VARIANT.test(`${r.title} ${r.disambiguation ?? ''}`)

// 同名同歌手只留一筆（最早發行的版本），順序沿用第一次出現的位置。
function dedupe(tracks: Track[]): Track[] {
  const byKey = new Map<string, Track>()
  for (const t of tracks) {
    const key = `${normalize(t.title)}|${normalize(t.artist)}`
    const kept = byKey.get(key)
    if (!kept) byKey.set(key, t)
    else if (t.releaseDate && (!kept.releaseDate || t.releaseDate < kept.releaseDate)) byKey.set(key, { ...t, key: kept.key })
  }
  return [...byKey.values()]
}

export async function searchMusicBrainz(term: string, signal?: AbortSignal): Promise<Track[]> {
  const { recordings = [] } = await get<{ recordings?: RawRecording[] }>(
    'recording',
    { query: term, dismax: 'true', limit: '30' },
    signal,
  )
  // 使用者沒有特別搜尋 Live 等版本時，原版排前面。
  const wantsVariant = VARIANT.test(term)
  const ordered = wantsVariant ? recordings : [...recordings.filter((r) => !isVariant(r)), ...recordings.filter(isVariant)]
  return dedupe(ordered.map(fromRecording)).slice(0, 20)
}

async function findArtistId(name: string): Promise<string | null> {
  const { artists = [] } = await get<{ artists?: { id: string; name: string; score: number }[] }>('artist', {
    query: `artist:${quote(name)}`,
    limit: '5',
  })
  const exact = artists.find((a) => normalize(a.name) === normalize(name))
  return exact?.id ?? artists.find((a) => a.score >= 90)?.id ?? null
}

// 用「瀏覽」而非「搜尋」：搜尋結果同分時順序每次不同，分頁會隨機漏歌；瀏覽的順序固定。
// 原始回應很大（每頁數百 KB），所以只快取整理後的歌曲清單。
async function artistTracks(name: string): Promise<Track[]> {
  const artistId = await findArtistId(name)
  if (!artistId) return []
  return cached(`musicbrainz:artist-tracks:${artistId}`, 7 * DAY, async () => {
    const releases: RawReleaseDetail[] = []
    for (let offset = 0; offset < 500; offset += 100) {
      const page = await request<{ 'release-count'?: number; releases?: RawReleaseDetail[] }>(
        urlOf('release', {
          artist: artistId,
          status: 'official',
          type: 'album|single|ep',
          inc: 'recordings release-groups artist-credits',
          limit: '100',
          offset: String(offset),
        }),
      )
      releases.push(...(page.releases ?? []))
      if (offset + 100 >= (page['release-count'] ?? 0)) break
    }
    const studio = releases.filter((r) => !r['release-group']?.['secondary-types']?.some((t) => /live|remix|dj-mix/i.test(t)))
    const tracks = studio.flatMap((r) => releaseTracks(r, { skipVariants: true }))
    // 同一首歌會出現在單曲、專輯與海外發行裡，海外版的歌名可能是羅馬拼音（ADRENA）或附上引號英文名
    // （オリオン 'Orion'）。先依錄音合併、再依歌名合併，保留最早發行的原歌名；新歌在前（MusicBrainz 沒有熱門度）。
    // 同一個錄音在海外發行常用羅馬拼音或英文名；只要另一筆有日文字，就視為翻譯版。
    const translated = (t: Track) => / '[^']+'$/.test(t.title) || /^[\x20-\x7e]+$/.test(t.title)
    const better = (t: Track, kept: Track | undefined) =>
      !kept ||
      (translated(kept) && !translated(t)) ||
      (translated(kept) === translated(t) && Boolean(t.releaseDate) && (!kept.releaseDate || t.releaseDate < kept.releaseDate))
    const pick = (list: Track[], keyOf: (t: Track) => string) => {
      const best = new Map<string, Track>()
      for (const t of list) if (better(t, best.get(keyOf(t)))) best.set(keyOf(t), t)
      return [...best.values()]
    }
    const byRecording = pick(tracks, (t) => t.key)
    const byTitle = pick(byRecording, (t) => normalize(t.title.replace(/ '[^']+'$/, '')))
    return byTitle.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
  })
}

// 專輯頁列出完整曲目；歌手清單（skipVariants）略過影片、Live、伴奏等版本。
function releaseTracks(release: RawReleaseDetail, { skipVariants = false } = {}): Track[] {
  const releaseDate = release.date ?? ''
  const isVariant = (t: RawReleaseDetail['media'][number]['tracks'][number]) =>
    t.recording.video === true || VARIANT.test(`${t.title} ${t.recording.disambiguation ?? ''}`)
  return (release.media ?? []).flatMap((m) =>
    m.tracks
      .filter((t) => !skipVariants || !isVariant(t))
      .map((t) => ({
        key: `musicbrainz:${t.recording.id}`,
        source: 'musicbrainz' as const,
        itunesId: null,
        title: t.title,
        artist: creditName(t['artist-credit'] ?? release['artist-credit']),
        album: release['release-group']?.title ?? release.title,
        releaseDate,
        releaseYear: yearOf(releaseDate),
        discNumber: m.position,
        trackNumber: t.position,
        artworkUrl: coverUrl(release['release-group']?.id),
        previewUrl: null,
        durationSec: t.length ? Math.round(t.length / 1000) : null,
      })),
  )
}

async function albumTracks(name: string, artist: string): Promise<Track[]> {
  const query = artist ? `release:${quote(name)} AND artist:${quote(artist)}` : `release:${quote(name)}`
  const { releases = [] } = await get<{ releases?: RawRelease[] }>('release', { query, limit: '10' })
  const formatRank = (r: RawRelease) => (r.media?.some((m) => m.format === 'Digital Media' || m.format === 'CD') ? 0 : 1)
  const release = releases
    .filter((r) => normalize(r.title) === normalize(name) && r.status === 'Official')
    .sort((a, b) => formatRank(a) - formatRank(b) || (a.date || '9').localeCompare(b.date || '9'))[0]
  if (!release) return []

  const detail = await get<RawReleaseDetail>(`release/${release.id}`, { inc: 'recordings artist-credits release-groups' })
  return releaseTracks(detail)
}

export function browseMusicBrainz(kind: BrowseKind, name: string, artist: string): Promise<Track[]> {
  return kind === 'artist' ? artistTracks(name) : albumTracks(name, artist)
}

import type { BrowseKind } from './browse'
import { cached, DAY } from './cache'
import { msg } from './i18n'
import { normalize } from './normalize'
import { yearOf, type Track } from './track'

type AppleTrack = Track & { artistId: number | null; collectionId: number | null }

interface RawTrack {
  kind?: unknown
  trackId?: unknown
  trackName?: unknown
  artistId?: unknown
  artistName?: unknown
  collectionId?: unknown
  collectionName?: unknown
  releaseDate?: unknown
  discNumber?: unknown
  trackNumber?: unknown
  artworkUrl100?: unknown
  previewUrl?: unknown
  trackTimeMillis?: unknown
}

const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const num = (v: unknown): number | null => (typeof v === 'number' ? v : null)

function parseTrack(raw: RawTrack): AppleTrack | null {
  const title = str(raw.trackName)
  if (raw.kind !== 'song' || typeof raw.trackId !== 'number' || !title) return null
  const releaseDate = str(raw.releaseDate) ?? ''
  const artwork = str(raw.artworkUrl100)
  return {
    key: `itunes:${raw.trackId}`,
    source: 'itunes',
    itunesId: raw.trackId,
    title,
    artist: str(raw.artistName) ?? '',
    album: (str(raw.collectionName) ?? '').replace(/ - (Single|EP)$/, ''),
    releaseDate,
    releaseYear: yearOf(releaseDate),
    discNumber: num(raw.discNumber) ?? 1,
    trackNumber: num(raw.trackNumber) ?? 0,
    artworkUrl: artwork ? artwork.replace('100x100bb', '600x600bb') : null,
    previewUrl: str(raw.previewUrl),
    durationSec: typeof raw.trackTimeMillis === 'number' ? Math.round(raw.trackTimeMillis / 1000) : null,
    artistId: num(raw.artistId),
    collectionId: num(raw.collectionId),
  }
}

// 不可加 media=music：iPhone Safari 帶這個參數會被 301 轉到 musics://，fetch 回報 Load failed。
const COMMON = { country: 'JP', lang: 'ja_jp' }

function call(path: 'search' | 'lookup', params: Record<string, string>, ttl: number, signal?: AbortSignal) {
  const url = `https://itunes.apple.com/${path}?${new URLSearchParams({ ...COMMON, ...params })}`
  return cached(url, ttl, async () => {
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error(res.status === 429 ? msg.appleRateLimited : msg.appleFailed(res.status))
    const body = (await res.json()) as { results?: RawTrack[] }
    return (body.results ?? []).flatMap((r) => parseTrack(r) ?? [])
  })
}

export function searchApple(term: string, signal?: AbortSignal): Promise<Track[]> {
  return call('search', { term, entity: 'song', limit: '20' }, DAY, signal)
}

async function albumTracks(collectionId: number): Promise<Track[]> {
  const tracks = await call('lookup', { id: String(collectionId), entity: 'song' }, 7 * DAY)
  return [...tracks].sort((a, b) => a.discNumber - b.discNumber || a.trackNumber - b.trackNumber)
}

// 同一首歌常同時出現在單曲與專輯，只留最早發行的版本；順序沿用 Apple 的（大致是熱門度）。
async function artistTracks(artistId: number): Promise<Track[]> {
  const tracks = await call('lookup', { id: String(artistId), entity: 'song', limit: '200' }, 7 * DAY)
  const earliest = new Map<string, Track>()
  for (const t of tracks) {
    const key = normalize(t.title)
    const kept = earliest.get(key)
    if (!kept || t.releaseDate < kept.releaseDate) earliest.set(key, t)
  }
  const keep = new Set(earliest.values())
  return tracks.filter((t) => keep.has(t))
}

// 沒有 iTunes ID 的歌：以名稱搜尋，取名稱完全相符的第一筆結果的 ID。
async function findIds(name: string, artist: string) {
  const results = await call('search', { term: `${name} ${artist}`.trim(), entity: 'song', limit: '50' }, DAY)
  const artistMatch = results.find((t) => normalize(t.artist) === normalize(artist || name))
  const albumMatch = results.find(
    (t) => normalize(t.album) === normalize(name) && (!artist || normalize(t.artist) === normalize(artist)),
  )
  return { artistId: artistMatch?.artistId ?? null, collectionId: albumMatch?.collectionId ?? null }
}

export async function browseApple(kind: BrowseKind, name: string, artist: string, itunesId: number | null) {
  let ids = { artistId: null as number | null, collectionId: null as number | null }
  if (itunesId) {
    const [t] = await call('lookup', { id: String(itunesId) }, 7 * DAY)
    if (t) ids = { artistId: t.artistId, collectionId: t.collectionId }
  }
  if (!(kind === 'artist' ? ids.artistId : ids.collectionId)) ids = await findIds(name, kind === 'album' ? artist : '')
  const id = kind === 'artist' ? ids.artistId : ids.collectionId
  if (!id) return []
  return kind === 'artist' ? artistTracks(id) : albumTracks(id)
}

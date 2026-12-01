import type { SongDraft } from '../types'
import { normalize } from './normalize'

export interface ItunesTrack {
  trackId: number
  trackName: string
  artistId: number | null
  artistName: string
  collectionId: number | null
  collectionName: string
  releaseDate: string
  releaseYear: number | null
  discNumber: number
  trackNumber: number
  artworkUrl: string | null
  previewUrl: string | null
  durationSec: number | null
}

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

function parseTrack(raw: RawTrack): ItunesTrack | null {
  const trackName = str(raw.trackName)
  if (raw.kind !== 'song' || typeof raw.trackId !== 'number' || !trackName) return null
  const release = str(raw.releaseDate) ?? ''
  const artwork = str(raw.artworkUrl100)
  return {
    trackId: raw.trackId,
    trackName,
    artistId: num(raw.artistId),
    artistName: str(raw.artistName) ?? '',
    collectionId: num(raw.collectionId),
    collectionName: (str(raw.collectionName) ?? '').replace(/ - (Single|EP)$/, ''),
    releaseDate: release,
    releaseYear: release ? new Date(release).getFullYear() : null,
    discNumber: num(raw.discNumber) ?? 1,
    trackNumber: num(raw.trackNumber) ?? 0,
    artworkUrl: artwork ? artwork.replace('100x100bb', '600x600bb') : null,
    previewUrl: str(raw.previewUrl),
    durationSec: typeof raw.trackTimeMillis === 'number' ? Math.round(raw.trackTimeMillis / 1000) : null,
  }
}

// 不可加 media=music：iPhone Safari 帶這個參數會被 301 轉到 musics://，fetch 回報 Load failed。
const COMMON = { country: 'JP', lang: 'ja_jp' }

async function call(path: 'search' | 'lookup', params: Record<string, string>, signal?: AbortSignal) {
  const url = `https://itunes.apple.com/${path}?${new URLSearchParams({ ...COMMON, ...params })}`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(res.status === 429 ? 'Apple 暫時限制查詢次數，請過一分鐘再試' : `iTunes 查詢失敗 (${res.status})`)
  const body = (await res.json()) as { results?: RawTrack[] }
  return (body.results ?? []).flatMap((r) => parseTrack(r) ?? [])
}

export function searchItunes(term: string, signal?: AbortSignal): Promise<ItunesTrack[]> {
  return call('search', { term, entity: 'song', limit: '20' }, signal)
}

export async function lookupTrack(trackId: number, signal?: AbortSignal): Promise<ItunesTrack | null> {
  return (await call('lookup', { id: String(trackId) }, signal))[0] ?? null
}

export async function albumTracks(collectionId: number, signal?: AbortSignal): Promise<ItunesTrack[]> {
  const tracks = await call('lookup', { id: String(collectionId), entity: 'song' }, signal)
  return tracks.sort((a, b) => a.discNumber - b.discNumber || a.trackNumber - b.trackNumber)
}

// 同一首歌常同時出現在單曲與專輯，只留最早發行的版本；順序沿用 Apple 的（大致是熱門度）。
export async function artistTracks(artistId: number, signal?: AbortSignal): Promise<ItunesTrack[]> {
  const tracks = await call('lookup', { id: String(artistId), entity: 'song', limit: '200' }, signal)
  const earliest = new Map<string, ItunesTrack>()
  for (const t of tracks) {
    const key = normalize(t.trackName)
    const kept = earliest.get(key)
    if (!kept || t.releaseDate < kept.releaseDate) earliest.set(key, t)
  }
  const keep = new Set(earliest.values())
  return tracks.filter((t) => keep.has(t))
}

// 沒有 iTunes ID 的手動新增歌曲：以名稱搜尋，取名稱完全相符的第一筆結果的 ID。
export async function findIds(
  name: string,
  artist: string,
  signal?: AbortSignal,
): Promise<{ artistId: number | null; collectionId: number | null }> {
  const results = await call('search', { term: `${name} ${artist}`.trim(), entity: 'song', limit: '50' }, signal)
  const artistMatch = results.find((t) => normalize(t.artistName) === normalize(artist || name))
  const albumMatch = results.find(
    (t) => normalize(t.collectionName) === normalize(name) && (!artist || normalize(t.artistName) === normalize(artist)),
  )
  return { artistId: artistMatch?.artistId ?? null, collectionId: albumMatch?.collectionId ?? null }
}

export function trackToDraft(t: ItunesTrack, base: SongDraft): SongDraft {
  return {
    ...base,
    title: t.trackName,
    artist: t.artistName,
    album: t.collectionName,
    release_year: t.releaseYear,
    artwork_url: t.artworkUrl,
    preview_url: t.previewUrl,
    itunes_track_id: t.trackId,
    duration_sec: t.durationSec,
  }
}

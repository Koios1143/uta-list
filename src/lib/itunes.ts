import type { SongDraft } from '../types'

export interface ItunesTrack {
  trackId: number
  trackName: string
  artistName: string
  collectionName: string
  releaseYear: number | null
  artworkUrl: string | null
  previewUrl: string | null
  durationSec: number | null
}

interface RawTrack {
  trackId?: unknown
  trackName?: unknown
  artistName?: unknown
  collectionName?: unknown
  releaseDate?: unknown
  artworkUrl100?: unknown
  previewUrl?: unknown
  trackTimeMillis?: unknown
}

const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

function parseTrack(raw: RawTrack): ItunesTrack | null {
  const trackName = str(raw.trackName)
  if (typeof raw.trackId !== 'number' || !trackName) return null
  const release = str(raw.releaseDate)
  const artwork = str(raw.artworkUrl100)
  return {
    trackId: raw.trackId,
    trackName,
    artistName: str(raw.artistName) ?? '',
    collectionName: (str(raw.collectionName) ?? '').replace(/ - (Single|EP)$/, ''),
    releaseYear: release ? new Date(release).getFullYear() : null,
    artworkUrl: artwork ? artwork.replace('100x100bb', '600x600bb') : null,
    previewUrl: str(raw.previewUrl),
    durationSec: typeof raw.trackTimeMillis === 'number' ? Math.round(raw.trackTimeMillis / 1000) : null,
  }
}

export async function searchItunes(term: string, signal?: AbortSignal): Promise<ItunesTrack[]> {
  const url = new URL('https://itunes.apple.com/search')
  url.search = new URLSearchParams({
    term,
    country: 'JP',
    // 不可加 media=music：iPhone Safari 帶這個參數會被 301 轉到 musics://，fetch 回報 Load failed。
    entity: 'song',
    lang: 'ja_jp',
    limit: '20',
  }).toString()
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`iTunes 搜尋失敗 (${res.status})`)
  const body = (await res.json()) as { results?: RawTrack[] }
  return (body.results ?? []).flatMap((r) => parseTrack(r) ?? [])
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

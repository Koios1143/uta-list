import type { SongDraft } from '../types'

export type TrackSource = 'itunes' | 'musicbrainz'

// Apple 與 MusicBrainz 共用的歌曲資料形狀。
export interface Track {
  key: string
  source: TrackSource
  itunesId: number | null
  title: string
  artist: string
  album: string
  releaseDate: string
  releaseYear: number | null
  discNumber: number
  trackNumber: number
  artworkUrl: string | null
  previewUrl: string | null
  durationSec: number | null
}

export const yearOf = (date: string): number | null => (date ? Number(date.slice(0, 4)) || null : null)

export function trackToDraft(t: Track, base: SongDraft): SongDraft {
  return {
    ...base,
    title: t.title,
    artist: t.artist,
    album: t.album,
    release_year: t.releaseYear,
    artwork_url: t.artworkUrl,
    preview_url: t.previewUrl,
    itunes_track_id: t.itunesId,
    duration_sec: t.durationSec,
  }
}

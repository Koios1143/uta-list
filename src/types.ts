export type Brand = 'joysound' | 'dam'
export type AvailabilityStatus = 'yes' | 'no' | 'unknown'

export const BRAND_LABEL: Record<Brand, string> = { joysound: 'JOYSOUND', dam: 'DAM' }

export interface Machine {
  id: number
  brand: Brand
  name: string
  sort: number
}

export interface ScoringSystem {
  id: number
  brand: Brand
  name: string
  max_score: number
  sort: number
}

export interface Song {
  id: string
  title: string
  artist: string
  album: string
  release_year: number | null
  artwork_url: string | null
  preview_url: string | null
  itunes_track_id: number | null
  youtube_url: string | null
  key_shift: number
  key_note: string
  tags: string[]
  lyrics_hint: string
  lyrics: string
  duration_sec: number | null
  notes: string
  created_at: string
}

export type SongDraft = Omit<Song, 'id' | 'created_at'>

export interface Availability {
  song_id: string
  machine_id: number
  status: AvailabilityStatus
  checked_at: string
}

export interface ScoreEntry {
  id: string
  song_id: string
  scoring_system_id: number
  score: number
  key_shift: number
  sung_at: string
  memo: string
}

export type ScoreDraft = Omit<ScoreEntry, 'id'>

export interface BestScore {
  song_id: string
  scoring_system_id: number
  best_score: number
  times_sung: number
}

export const KEY_RANGE = 7

export function formatKey(shift: number): string {
  if (shift === 0) return '原調'
  return shift > 0 ? `+${shift}` : `${shift}`
}

export function emptySongDraft(): SongDraft {
  return {
    title: '',
    artist: '',
    album: '',
    release_year: null,
    artwork_url: null,
    preview_url: null,
    itunes_track_id: null,
    youtube_url: null,
    key_shift: 0,
    key_note: '',
    tags: [],
    lyrics_hint: '',
    lyrics: '',
    duration_sec: null,
    notes: '',
  }
}

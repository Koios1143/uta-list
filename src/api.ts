import { supabase } from './lib/supabase'
import type {
  Availability,
  AvailabilityStatus,
  BestScore,
  Machine,
  ScoreDraft,
  ScoreEntry,
  ScoringSystem,
  Song,
  SongDraft,
} from './types'

function unwrap<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  if (data === null) throw new Error('查無資料')
  return data
}

export interface Catalog {
  machines: Machine[]
  scoringSystems: ScoringSystem[]
}

export async function fetchCatalog(): Promise<Catalog> {
  const [machines, scoringSystems] = await Promise.all([
    supabase.from('machines').select('*').order('brand').order('sort'),
    supabase.from('scoring_systems').select('*').order('brand').order('sort'),
  ])
  return {
    machines: unwrap(machines) as Machine[],
    scoringSystems: (unwrap(scoringSystems) as ScoringSystem[]).map((s) => ({
      ...s,
      max_score: Number(s.max_score),
    })),
  }
}

export interface SongIndex {
  songs: Song[]
  best: BestScore[]
  availability: Availability[]
}

export async function fetchSongIndex(): Promise<SongIndex> {
  const [songs, best, availability] = await Promise.all([
    supabase.from('songs').select('*').order('created_at', { ascending: false }),
    supabase.from('song_best_scores').select('*'),
    supabase.from('availability').select('*'),
  ])
  return {
    songs: unwrap(songs) as Song[],
    best: (unwrap(best) as BestScore[]).map((b) => ({ ...b, best_score: Number(b.best_score) })),
    availability: unwrap(availability) as Availability[],
  }
}

export interface SongDetail {
  song: Song
  availability: Availability[]
  scores: ScoreEntry[]
}

export async function fetchSongDetail(id: string): Promise<SongDetail> {
  const [song, availability, scores] = await Promise.all([
    supabase.from('songs').select('*').eq('id', id).single(),
    supabase.from('availability').select('*').eq('song_id', id),
    supabase.from('score_entries').select('*').eq('song_id', id).order('sung_at').order('created_at'),
  ])
  return {
    song: unwrap(song) as Song,
    availability: unwrap(availability) as Availability[],
    scores: (unwrap(scores) as ScoreEntry[]).map((s) => ({ ...s, score: Number(s.score) })),
  }
}

export async function saveSong(draft: SongDraft, id?: string): Promise<Song> {
  const query = id
    ? supabase.from('songs').update(draft).eq('id', id)
    : supabase.from('songs').insert(draft)
  return unwrap(await query.select().single()) as Song
}

export async function updateSong(id: string, patch: Partial<SongDraft>): Promise<void> {
  const { error } = await supabase.from('songs').update(patch).eq('id', id)
  if (error) throw new Error(error.message)
}

export type SongKey = Pick<Song, 'id' | 'title' | 'artist' | 'itunes_track_id'>

export async function fetchSongKeys(): Promise<SongKey[]> {
  return unwrap(await supabase.from('songs').select('id, title, artist, itunes_track_id')) as SongKey[]
}

export async function deleteSong(id: string): Promise<void> {
  const { error } = await supabase.from('songs').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function setAvailability(
  songId: string,
  machineId: number,
  status: AvailabilityStatus,
): Promise<void> {
  const { error } = await supabase
    .from('availability')
    .upsert({ song_id: songId, machine_id: machineId, status, checked_at: new Date().toISOString() })
  if (error) throw new Error(error.message)
}

export async function setAvailabilityMany(songId: string, statuses: Map<number, AvailabilityStatus>): Promise<void> {
  if (statuses.size === 0) return
  const checked_at = new Date().toISOString()
  const rows = [...statuses].map(([machine_id, status]) => ({ song_id: songId, machine_id, status, checked_at }))
  const { error } = await supabase.from('availability').upsert(rows)
  if (error) throw new Error(error.message)
}

export async function addScore(draft: ScoreDraft): Promise<void> {
  const { error } = await supabase.from('score_entries').insert(draft)
  if (error) throw new Error(error.message)
}

export async function deleteScore(id: string): Promise<void> {
  const { error } = await supabase.from('score_entries').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

import { supabase } from './lib/supabase'
import { msg } from './lib/i18n'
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
  if (data === null) throw new Error(msg.noData)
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

// Supabase 一次最多回傳 1000 筆（max_rows），超過的部分會被默默截掉，所以分頁讀到完。
// page 必須有固定排序，翻頁才不會重複或漏掉。
const PAGE = 1000

async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += PAGE) {
    const rows = unwrap(await page(from, from + PAGE - 1))
    all.push(...rows)
    if (rows.length < PAGE) return all
  }
}

export interface SongIndex {
  songs: Song[]
  best: BestScore[]
  availability: Availability[]
}

export async function fetchSongIndex(): Promise<SongIndex> {
  const [songs, best, availability] = await Promise.all([
    fetchAll<Song>((from, to) =>
      supabase.from('songs').select('*').order('created_at', { ascending: false }).order('id').range(from, to),
    ),
    fetchAll<BestScore>((from, to) =>
      supabase.from('song_best_scores').select('*').order('song_id').order('scoring_system_id').range(from, to),
    ),
    fetchAll<Availability>((from, to) =>
      supabase.from('availability').select('*').order('song_id').order('machine_id').range(from, to),
    ),
  ])
  return {
    songs,
    best: best.map((b) => ({ ...b, best_score: Number(b.best_score) })),
    availability,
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
  return fetchAll<SongKey>((from, to) =>
    supabase.from('songs').select('id, title, artist, itunes_track_id').order('id').range(from, to),
  )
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

import { useMemo, useState } from 'react'
import { fetchSongKeys, saveSong, updateSong, type SongKey } from '../api'
import { emptySongDraft } from '../types'
import { autoCheckAvailability } from './karaokeAvailability'
import { fetchLyrics } from './lyrics'
import { normalize } from './normalize'
import { trackToDraft, type Track } from './track'
import { useLoad } from './useLoad'

const songKey = (title: string, artist: string) => `${normalize(title)}|${normalize(artist)}`

export type AddState = { state: 'adding' } | { state: 'added'; id: string } | { state: 'error'; message: string }

export interface QuickAdd {
  // 已在歌單（原本就有，或剛剛加入）時回傳歌曲 id。
  songIdOf: (t: Track) => string | null
  stateOf: (t: Track) => AddState | undefined
  add: (t: Track) => void
}

// 清單頁與搜尋頁共用：標出已在歌單的歌，並一鍵加入。
export function useQuickAdd(): QuickAdd {
  const [keys] = useLoad(fetchSongKeys, [])
  const [adds, setAdds] = useState<Map<string, AddState>>(new Map())

  const existing = useMemo(() => {
    const byTrack = new Map<number, string>()
    const byName = new Map<string, string>()
    for (const k of keys.state === 'ready' ? keys.data : ([] as SongKey[])) {
      if (k.itunes_track_id) byTrack.set(k.itunes_track_id, k.id)
      byName.set(songKey(k.title, k.artist), k.id)
    }
    return (t: Track) => (t.itunesId ? byTrack.get(t.itunesId) : undefined) ?? byName.get(songKey(t.title, t.artist))
  }, [keys])

  const mark = (key: string, state: AddState) => setAdds((prev) => new Map(prev).set(key, state))

  async function add(t: Track) {
    mark(t.key, { state: 'adding' })
    try {
      const song = await saveSong(trackToDraft(t, emptySongDraft()))
      mark(t.key, { state: 'added', id: song.id })
      // 歌詞與 DAM／JOYSOUND 收錄機種在背景補上，不讓使用者等。
      fetchLyrics(t.title, t.artist, t.durationSec)
        .then((lyrics) => (lyrics ? updateSong(song.id, { lyrics }) : undefined))
        .catch(() => {})
      autoCheckAvailability(song).catch(() => {})
    } catch (err) {
      mark(t.key, { state: 'error', message: (err as Error).message })
    }
  }

  return {
    songIdOf: (t) => {
      const added = adds.get(t.key)
      return existing(t) ?? (added?.state === 'added' ? added.id : null)
    },
    stateOf: (t) => adds.get(t.key),
    add: (t) => void add(t),
  }
}

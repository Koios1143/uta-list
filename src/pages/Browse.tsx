import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { fetchSongKeys, saveSong, updateSong, type SongKey } from '../api'
import Artwork from '../components/Artwork'
import Icon from '../components/Icon'
import { albumTracks, artistTracks, findIds, lookupTrack, trackToDraft, type ItunesTrack } from '../lib/itunes'
import { fetchLyrics } from '../lib/lyrics'
import { normalize } from '../lib/normalize'
import { useLoad } from '../lib/useLoad'
import { emptySongDraft } from '../types'
import type { BrowseKind } from '../lib/browse'

async function loadTracks(kind: BrowseKind, name: string, artist: string, track: number | null) {
  let ids = { artistId: null as number | null, collectionId: null as number | null }
  if (track) {
    const t = await lookupTrack(track)
    if (t) ids = { artistId: t.artistId, collectionId: t.collectionId }
  }
  if (!(kind === 'artist' ? ids.artistId : ids.collectionId)) {
    ids = await findIds(name, kind === 'album' ? artist : '')
  }
  const id = kind === 'artist' ? ids.artistId : ids.collectionId
  if (!id) return []
  return kind === 'artist' ? artistTracks(id) : albumTracks(id)
}

const songKey = (title: string, artist: string) => `${normalize(title)}|${normalize(artist)}`

type AddState = { state: 'adding' } | { state: 'added'; id: string } | { state: 'error'; message: string }

export default function Browse() {
  const { kind } = useParams() as { kind: BrowseKind }
  const [params] = useSearchParams()
  const name = params.get('name') ?? ''
  const artist = params.get('artist') ?? ''
  const track = Number(params.get('track')) || null
  const navigate = useNavigate()

  const [tracks] = useLoad(() => loadTracks(kind, name, artist, track), [kind, name, artist, track])
  const [keys] = useLoad(fetchSongKeys, [])
  const [adds, setAdds] = useState<Map<number, AddState>>(new Map())
  const [filter, setFilter] = useState('')

  const existing = useMemo(() => {
    const byTrack = new Map<number, string>()
    const byName = new Map<string, string>()
    for (const k of keys.state === 'ready' ? keys.data : ([] as SongKey[])) {
      if (k.itunes_track_id) byTrack.set(k.itunes_track_id, k.id)
      byName.set(songKey(k.title, k.artist), k.id)
    }
    return (t: ItunesTrack) => byTrack.get(t.trackId) ?? byName.get(songKey(t.trackName, t.artistName))
  }, [keys])

  function mark(trackId: number, state: AddState) {
    setAdds((prev) => new Map(prev).set(trackId, state))
  }

  async function add(t: ItunesTrack) {
    mark(t.trackId, { state: 'adding' })
    try {
      const song = await saveSong(trackToDraft(t, emptySongDraft()))
      mark(t.trackId, { state: 'added', id: song.id })
      // 歌詞在背景補上，不讓使用者等。
      fetchLyrics(t.trackName, t.artistName, t.durationSec)
        .then((lyrics) => (lyrics ? updateSong(song.id, { lyrics }) : undefined))
        .catch(() => {})
    } catch (err) {
      mark(t.trackId, { state: 'error', message: (err as Error).message })
    }
  }

  const list = tracks.state === 'ready' ? tracks.data : []
  const q = normalize(filter)
  const shown = q ? list.filter((t) => normalize(`${t.trackName} ${t.collectionName}`).includes(q)) : list
  const cover = list[0]?.artworkUrl ?? null
  const inList = list.filter((t) => existing(t) || adds.get(t.trackId)?.state === 'added').length

  return (
    <>
      <div className="page-head">
        <button type="button" className="icon-button" aria-label="返回" onClick={() => navigate(-1)}>
          <Icon name="back" />
        </button>
        <span className="muted small">{kind === 'artist' ? '歌手' : '專輯'}</span>
      </div>

      <section className="card browse-head">
        {kind === 'album' && <Artwork url={cover} size={96} />}
        <div className="grow">
          <h1>{name}</h1>
          {kind === 'album' && artist && (
            <Link className="text-link" to={`/browse/artist?${new URLSearchParams({ name: artist, ...(track ? { track: String(track) } : {}) })}`}>
              {artist} <Icon name="chevron" size={14} />
            </Link>
          )}
          {tracks.state === 'ready' && (
            <p className="muted small">
              {list.length} 首 · 歌單裡有 {inList} 首
            </p>
          )}
        </div>
      </section>

      {kind === 'artist' && list.length > 12 && (
        <label className="search browse-filter">
          <Icon name="search" />
          <input type="search" aria-label="篩選歌曲" placeholder="篩選歌名或專輯" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
      )}

      {tracks.state === 'loading' && <div className="card skeleton" aria-busy="true" aria-label="載入中" />}
      {tracks.state === 'error' && <p className="error">{tracks.message}</p>}
      {tracks.state === 'ready' && list.length === 0 && (
        <div className="empty">
          <Icon name="search" size={40} />
          <p>在 Apple Music 找不到這個{kind === 'artist' ? '歌手' : '專輯'}</p>
        </div>
      )}

      <ul className="song-list">
        {shown.map((t) => {
          const ownId = existing(t)
          const add$ = adds.get(t.trackId)
          const addedId = ownId ?? (add$?.state === 'added' ? add$.id : null)
          return (
            <li key={t.trackId} className="song-row browse-row">
              {kind === 'album' ? (
                <span className="track-no">{t.trackNumber}</span>
              ) : (
                <Artwork url={t.artworkUrl} size={48} />
              )}
              <div className="song-meta">
                <strong className="song-title">{t.trackName}</strong>
                <span className="muted small">
                  {kind === 'artist' ? [t.collectionName, t.releaseYear].filter(Boolean).join(' · ') : t.artistName}
                </span>
                {add$?.state === 'error' && <span className="error small">{add$.message}</span>}
              </div>
              {addedId ? (
                <Link className="in-list" to={`/song/${addedId}`} aria-label={`${t.trackName} 已在歌單，打開`}>
                  已加入
                </Link>
              ) : (
                <button
                  type="button"
                  className="add-button"
                  aria-label={`把 ${t.trackName} 加入歌單`}
                  disabled={add$?.state === 'adding'}
                  onClick={() => add(t)}
                >
                  <Icon name="plus" size={22} />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

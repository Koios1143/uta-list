import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Artwork from '../components/Artwork'
import Icon from '../components/Icon'
import TrackRow from '../components/TrackRow'
import { browsePath } from '../lib/browse'
import { msg } from '../lib/i18n'
import { searchTracks } from '../lib/music'
import { normalize } from '../lib/normalize'
import type { Track } from '../lib/track'
import { useQuickAdd } from '../lib/useQuickAdd'

type Results = { term: string; tracks: Track[] } | { term: string; error: string }

// 歌手從歌曲結果整理出來（名稱與關鍵字互相包含者），一次搜尋就同時得到歌手與歌曲，省下 Apple 的查詢次數。
function artistsIn(tracks: Track[], term: string): Track[] {
  const q = normalize(term)
  const byArtist = new Map<string, Track>()
  for (const t of tracks) {
    const a = normalize(t.artist)
    if (a && (a.includes(q) || q.includes(a)) && !byArtist.has(a)) byArtist.set(a, t)
  }
  return [...byArtist.values()].slice(0, 4)
}

export default function Search() {
  const navigate = useNavigate()
  // 關鍵字放在網址上：從新增畫面返回時，結果還在。
  const [params, setParams] = useSearchParams()
  const term = params.get('q') ?? ''
  const [input, setInput] = useState(term)
  const [results, setResults] = useState<Results | null>(null)
  const quick = useQuickAdd()
  // 帶著關鍵字打開（例如從新增畫面返回）時立刻搜尋，結果有快取，不必等打字的延遲。
  const opening = useRef(true)

  useEffect(() => {
    const q = input.trim()
    if (q.length < 2) return
    const ctrl = new AbortController()
    const delay = opening.current ? 0 : 350
    opening.current = false
    const timer = setTimeout(() => {
      setParams({ q }, { replace: true })
      searchTracks(q, ctrl.signal).then(
        (tracks) => setResults({ term: q, tracks }),
        (e: Error) => e.name !== 'AbortError' && setResults({ term: q, error: e.message }),
      )
    }, delay)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [input, setParams])

  const q = input.trim()
  const current = results && results.term === q ? results : null
  const tracks = current && 'tracks' in current ? current.tracks : []
  const artists = artistsIn(tracks, q)

  return (
    <>
      <div className="page-head">
        <button type="button" className="icon-button" aria-label={msg.back} onClick={() => navigate(-1)}>
          <Icon name="back" />
        </button>
        <h1>{msg.search}</h1>
      </div>

      <label className="search">
        <Icon name="search" />
        <input
          type="search"
          aria-label={msg.searchArtistOrSong}
          placeholder={msg.searchHint}
          autoFocus={!term}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
      </label>

      {q.length >= 2 && !current && <div className="card skeleton search-skeleton" aria-busy="true" aria-label={msg.searching} />}
      {current && 'error' in current && <p className="error">{current.error}</p>}
      {current && 'tracks' in current && tracks.length === 0 && (
        <div className="empty">
          <Icon name="search" size={40} />
          <p>{msg.notFound(q)}</p>
        </div>
      )}
      {tracks[0]?.source === 'musicbrainz' && <p className="muted small">{msg.fromMusicBrainz}</p>}

      {artists.length > 0 && (
        <section className="search-section">
          <h2>{msg.artist}</h2>
          <ul className="song-list">
            {artists.map((t) => (
              <li key={t.artist}>
                <Link className="song-row browse-row artist-row" to={browsePath('artist', { itunes_track_id: t.itunesId, artist: t.artist, album: t.album })}>
                  <span className="artist-avatar" aria-hidden="true">
                    <Icon name="mic" size={22} />
                  </span>
                  <div className="song-meta">
                    <strong className="song-title">{t.artist}</strong>
                    <span className="muted small">{msg.seeAllSongs}</span>
                  </div>
                  <Icon name="chevron" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tracks.length > 0 && (
        <section className="search-section">
          <h2>{msg.songs}</h2>
          <ul className="song-list">
            {tracks.map((t) => (
              <TrackRow
                key={t.key}
                track={t}
                quick={quick}
                leading={<Artwork url={t.artworkUrl} size={48} />}
                detail={[t.artist, t.album, t.releaseYear].filter(Boolean).join(' · ')}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

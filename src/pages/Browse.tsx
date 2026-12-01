import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Artwork from '../components/Artwork'
import Icon from '../components/Icon'
import TrackRow from '../components/TrackRow'
import type { BrowseKind } from '../lib/browse'
import { browseTracks } from '../lib/music'
import { normalize } from '../lib/normalize'
import { useLoad } from '../lib/useLoad'
import { useQuickAdd } from '../lib/useQuickAdd'

export default function Browse() {
  const { kind } = useParams() as { kind: BrowseKind }
  const [params] = useSearchParams()
  const name = params.get('name') ?? ''
  const artist = params.get('artist') ?? ''
  const track = Number(params.get('track')) || null
  const navigate = useNavigate()

  const [tracks] = useLoad(() => browseTracks(kind, name, artist, track), [kind, name, artist, track])
  const quick = useQuickAdd()
  const [filter, setFilter] = useState('')

  const list = tracks.state === 'ready' ? tracks.data : []
  const q = normalize(filter)
  const shown = q ? list.filter((t) => normalize(`${t.title} ${t.album}`).includes(q)) : list
  const cover = list[0]?.artworkUrl ?? null
  const inList = list.filter((t) => quick.songIdOf(t)).length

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
          {list[0]?.source === 'musicbrainz' && <p className="muted small">資料來源：MusicBrainz（Apple Music 找不到或暫時無法使用）</p>}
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
        {shown.map((t) => (
          <TrackRow
            key={t.key}
            track={t}
            quick={quick}
            leading={kind === 'album' ? <span className="track-no">{t.trackNumber}</span> : <Artwork url={t.artworkUrl} size={48} />}
            detail={kind === 'artist' ? [t.album, t.releaseYear].filter(Boolean).join(' · ') : t.artist}
          />
        ))}
      </ul>
    </>
  )
}

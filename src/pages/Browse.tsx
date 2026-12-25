import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Artwork from '../components/Artwork'
import Icon from '../components/Icon'
import TrackRow from '../components/TrackRow'
import type { BrowseKind } from '../lib/browse'
import { msg } from '../lib/i18n'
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
        <button type="button" className="icon-button" aria-label={msg.back} onClick={() => navigate(-1)}>
          <Icon name="back" />
        </button>
        <span className="muted small">{kind === 'artist' ? msg.artist : msg.album}</span>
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
            <p className="muted small">{msg.browseCount(list.length, inList)}</p>
          )}
          {list[0]?.source === 'musicbrainz' && <p className="muted small">{msg.sourceMusicBrainz}</p>}
        </div>
      </section>

      {kind === 'artist' && list.length > 12 && (
        <label className="search browse-filter">
          <Icon name="search" />
          <input type="search" aria-label={msg.filterSongs} placeholder={msg.filterSongsHint} value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
      )}

      {tracks.state === 'loading' && <div className="card skeleton" aria-busy="true" aria-label={msg.loading} />}
      {tracks.state === 'error' && <p className="error">{tracks.message}</p>}
      {tracks.state === 'ready' && list.length === 0 && (
        <div className="empty">
          <Icon name="search" size={40} />
          <p>{kind === 'artist' ? msg.artistNotFound : msg.albumNotFound}</p>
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

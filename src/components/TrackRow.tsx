import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { QuickAdd } from '../lib/useQuickAdd'
import type { Track } from '../lib/track'
import Icon from './Icon'

export interface NewSongState {
  track: Track
}

// 點歌曲本身：已在歌單就打開那首歌，否則進新增畫面並帶好資料（可先試聽）。右邊的 ＋ 則是一鍵加入。
export default function TrackRow({ track, leading, detail, quick }: { track: Track; leading: ReactNode; detail: string; quick: QuickAdd }) {
  const songId = quick.songIdOf(track)
  const add = quick.stateOf(track)
  const state: NewSongState = { track }
  return (
    <li className="song-row browse-row">
      <Link
        className="track-open"
        to={songId ? `/song/${songId}` : '/new'}
        state={songId ? undefined : state}
        aria-label={songId ? `打開 ${track.title}` : `查看並新增 ${track.title}`}
      >
        {leading}
        <div className="song-meta">
          <strong className="song-title">{track.title}</strong>
          <span className="muted small">{detail}</span>
          {add?.state === 'error' && <span className="error small">{add.message}</span>}
        </div>
      </Link>
      {songId ? (
        <Link className="in-list" to={`/song/${songId}`} aria-label={`${track.title} 已在歌單，打開`}>
          已加入
        </Link>
      ) : (
        <button
          type="button"
          className="add-button"
          aria-label={`把 ${track.title} 加入歌單`}
          disabled={add?.state === 'adding'}
          onClick={() => quick.add(track)}
        >
          <Icon name="plus" size={22} />
        </button>
      )}
    </li>
  )
}

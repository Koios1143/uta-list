import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSongIndex, type Catalog, type SongIndex } from '../api'
import { dismissBulkCheck, runBulkCheck, stopBulkCheck, useBulkCheck, type BulkSong } from '../lib/bulkCheck'
import { msg } from '../lib/i18n'
import { normalize } from '../lib/normalize'
import { useLoad } from '../lib/useLoad'
import Artwork from '../components/Artwork'
import Icon from '../components/Icon'
import KeyBadge from '../components/KeyBadge'
import { BRAND_LABEL, type Brand, type Song } from '../types'

type BrandFilter = 'all' | Brand
type SortKey = 'recent' | 'title' | 'artist'

const SORTERS: Record<SortKey, (a: Song, b: Song) => number> = {
  recent: (a, b) => b.created_at.localeCompare(a.created_at),
  title: (a, b) => a.title.localeCompare(b.title, 'ja'),
  artist: (a, b) => a.artist.localeCompare(b.artist, 'ja') || a.title.localeCompare(b.title, 'ja'),
}

const BRAND_FILTERS: BrandFilter[] = ['all', 'dam', 'joysound']

export default function SongList({ catalog }: { catalog: Catalog }) {
  const [index, reload] = useLoad(fetchSongIndex, [])
  const [query, setQuery] = useState('')
  const [brand, setBrand] = useState<BrandFilter>('all')
  const [machineId, setMachineId] = useState<number | null>(null)
  const [sort, setSort] = useState<SortKey>('recent')

  function chooseBrand(next: BrandFilter) {
    setBrand(next)
    setMachineId(null)
  }

  return (
    <>
      <div className="toolbar">
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            aria-label={msg.searchSongs}
            placeholder={msg.searchSongsHint}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="filters">
          <div className="chips" role="group" aria-label={msg.brandGroup}>
            {BRAND_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                className="chip-button"
                aria-pressed={brand === f}
                onClick={() => chooseBrand(f)}
              >
                {f === 'all' ? msg.all : BRAND_LABEL[f]}
              </button>
            ))}
          </div>
          <select aria-label={msg.sort} value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="recent">{msg.sortRecent}</option>
            <option value="title">{msg.sortTitle}</option>
            <option value="artist">{msg.sortArtist}</option>
          </select>
        </div>
        {brand !== 'all' && (
          <select
            aria-label={msg.machine}
            value={machineId ?? ''}
            onChange={(e) => setMachineId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{msg.onAnyMachine(BRAND_LABEL[brand])}</option>
            {catalog.machines
              .filter((m) => m.brand === brand)
              .map((m) => (
                <option key={m.id} value={m.id}>{msg.onMachine(m.name)}</option>
              ))}
          </select>
        )}
      </div>
      {index.state === 'ready' && <BulkCheckBar index={index.data} catalog={catalog} onFinish={reload} />}
      {index.state === 'loading' && <SkeletonList />}
      {index.state === 'error' && <p className="error">{index.message}</p>}
      {index.state === 'ready' && (
        <Results index={index.data} catalog={catalog} query={query} brand={brand} machineId={machineId} sort={sort} />
      )}
    </>
  )
}

// 要重新查詢的歌：
// - 有任一機台記為「無」或「?」：可能是官網真的沒有，也可能是之前比對錯版本，依官網結果更新全部機台。
// - 有機台還沒有紀錄（例如後來才加的 Switch）：只補上缺的機台，已有的標記不動。
function BulkCheckBar({ index, catalog, onFinish }: { index: SongIndex; catalog: Catalog; onFinish: () => void }) {
  const bulk = useBulkCheck()
  // 更新期間可能切到別的頁面再回來，所以在看到完成時重新載入，而不是由開始更新的那個畫面負責。
  const finished = bulk.state === 'finished'
  useEffect(() => {
    if (finished) onFinish()
  }, [finished, onFinish])

  const targets = useMemo(() => {
    const marked = new Map<string, number[]>()
    const doubtful = new Set<string>()
    for (const a of index.availability) {
      marked.set(a.song_id, [...(marked.get(a.song_id) ?? []), a.machine_id])
      if (a.status !== 'yes') doubtful.add(a.song_id)
    }
    return index.songs.flatMap((s): BulkSong[] => {
      const has = marked.get(s.id) ?? []
      const missing = catalog.machines.filter((m) => !has.includes(m.id)).map((m) => m.id)
      const song = { id: s.id, title: s.title, artist: s.artist, marked: has }
      if (doubtful.has(s.id)) return [song]
      if (missing.length) return [{ ...song, machineIds: missing }]
      return []
    })
  }, [index, catalog])

  if (bulk.state === 'running') {
    return (
      <div className="card bulk-check" role="status">
        <div className="bulk-head">
          <span>
            {msg.bulkRunning(bulk.done + 1, bulk.total)}
            <span className="muted small bulk-current">{bulk.current}</span>
          </span>
          <button type="button" className="ghost" onClick={stopBulkCheck}>{msg.bulkStop}</button>
        </div>
        <progress max={bulk.total} value={bulk.done} />
        <p className="muted small">{msg.bulkKeepOpen}</p>
      </div>
    )
  }
  if (bulk.state === 'finished') {
    return (
      <div className="card bulk-check" role="status">
        <div className="bulk-head">
          <span>{msg.bulkFinished(bulk.updated, bulk.total, bulk.stopped)}</span>
          <button type="button" className="ghost" onClick={dismissBulkCheck}>{msg.bulkClose}</button>
        </div>
        {bulk.failed.length > 0 && (
          <p className="error small">{msg.bulkFailed(bulk.failed.join(msg.listSeparator))}</p>
        )}
      </div>
    )
  }
  if (targets.length === 0) return null

  function start() {
    const minutes = Math.max(1, Math.ceil((targets.length * 4) / 60))
    if (confirm(msg.bulkConfirm(targets.length, minutes))) void runBulkCheck(targets)
  }

  return (
    <div className="card bulk-check">
      <div className="bulk-head">
        <span className="small">{msg.bulkPending(targets.length)}</span>
        <button type="button" className="ghost" onClick={start}>
          <Icon name="refresh" size={18} /> {msg.bulkStart}
        </button>
      </div>
    </div>
  )
}

function SkeletonList() {
  return (
    <ul className="song-list" aria-busy="true" aria-label={msg.loading}>
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="song-row skeleton">
          <div className="artwork" style={{ width: 56, height: 56 }} />
          <div className="song-meta">
            <span className="bar" style={{ width: '60%' }} />
            <span className="bar" style={{ width: '35%' }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Results(props: {
  index: SongIndex
  catalog: Catalog
  query: string
  brand: BrandFilter
  machineId: number | null
  sort: SortKey
}) {
  const { index, catalog, query, brand, machineId, sort } = props

  const machineBrand = useMemo(() => new Map(catalog.machines.map((m) => [m.id, m.brand])), [catalog])
  const systemById = useMemo(() => new Map(catalog.scoringSystems.map((s) => [s.id, s])), [catalog])

  const availableOn = useMemo(() => {
    const map = new Map<string, Set<number>>()
    for (const a of index.availability) {
      if (a.status !== 'yes') continue
      if (!map.has(a.song_id)) map.set(a.song_id, new Set())
      map.get(a.song_id)!.add(a.machine_id)
    }
    return map
  }, [index])

  // 每首歌在各品牌的最高分（同品牌的採點都是 100 分制，取最高的那個方案）。
  const bestBySong = useMemo(() => {
    const map = new Map<string, Partial<Record<Brand, { score: number; system: string }>>>()
    for (const b of index.best) {
      const sys = systemById.get(b.scoring_system_id)
      if (!sys) continue
      const entry = map.get(b.song_id) ?? {}
      if (!entry[sys.brand] || entry[sys.brand]!.score < b.best_score) {
        entry[sys.brand] = { score: b.best_score, system: sys.name }
      }
      map.set(b.song_id, entry)
    }
    return map
  }, [index, systemById])

  const songs = useMemo(() => {
    const q = normalize(query)
    const matchesFilter = (s: Song) => {
      if (brand === 'all') return true
      const ids = availableOn.get(s.id)
      if (!ids) return false
      if (machineId !== null) return ids.has(machineId)
      return [...ids].some((id) => machineBrand.get(id) === brand)
    }
    const matchesQuery = (s: Song) =>
      !q ||
      normalize([s.title, s.artist, s.album, s.tags.join(' '), s.lyrics, s.notes].join('\n')).includes(q)
    return index.songs.filter((s) => matchesFilter(s) && matchesQuery(s)).sort(SORTERS[sort])
  }, [index, query, brand, machineId, sort, availableOn, machineBrand])

  if (index.songs.length === 0) {
    return (
      <div className="empty">
        <Icon name="music" size={40} />
        <p>{msg.emptyList}</p>
        <Link to="/new" className="button primary">
          <Icon name="plus" /> {msg.addFirstSong}
        </Link>
      </div>
    )
  }
  if (songs.length === 0) {
    return (
      <div className="empty">
        <Icon name="search" size={40} />
        <p>{msg.noMatches}</p>
        {brand !== 'all' && <p className="small muted">{msg.onlyAvailableShown}</p>}
      </div>
    )
  }

  return (
    <>
    <p className="count small muted">{msg.songCount(songs.length)}</p>
    <ul className="song-list">
      {songs.map((s) => (
        <li key={s.id}>
          <Link to={`/song/${s.id}`} className="song-row">
            <Artwork url={s.artwork_url} size={56} />
            <div className="song-meta">
              <strong className="song-title">{s.title}</strong>
              <span className="muted small">{[s.artist, s.release_year].filter(Boolean).join(' · ')}</span>
              <span className="scores">
                {(['dam', 'joysound'] as const).map((b) => {
                  const best = bestBySong.get(s.id)?.[b]
                  return best ? (
                    <span key={b} className="score-tag" title={best.system}>
                      <span className="score-brand">{BRAND_LABEL[b]}</span> {best.score.toFixed(3)}
                    </span>
                  ) : null
                })}
              </span>
            </div>
            <KeyBadge shift={s.key_shift} />
          </Link>
        </li>
      ))}
    </ul>
    </>
  )
}

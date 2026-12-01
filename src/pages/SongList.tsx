import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSongIndex, type Catalog, type SongIndex } from '../api'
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

const BRAND_FILTERS: { value: BrandFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'dam', label: BRAND_LABEL.dam },
  { value: 'joysound', label: BRAND_LABEL.joysound },
]

export default function SongList({ catalog }: { catalog: Catalog }) {
  const [index] = useLoad(fetchSongIndex, [])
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
            aria-label="搜尋歌曲"
            placeholder="歌名、歌手、標籤、一句歌詞…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="filters">
          <div className="chips" role="group" aria-label="機台品牌">
            {BRAND_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className="chip-button"
                aria-pressed={brand === f.value}
                onClick={() => chooseBrand(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <select aria-label="排序" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="recent">最近新增</option>
            <option value="title">依歌名</option>
            <option value="artist">依歌手</option>
          </select>
        </div>
        {brand !== 'all' && (
          <select
            aria-label="機種"
            value={machineId ?? ''}
            onChange={(e) => setMachineId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{BRAND_LABEL[brand]} 任一機種有收錄</option>
            {catalog.machines
              .filter((m) => m.brand === brand)
              .map((m) => (
                <option key={m.id} value={m.id}>{m.name} 有收錄</option>
              ))}
          </select>
        )}
      </div>
      {index.state === 'loading' && <SkeletonList />}
      {index.state === 'error' && <p className="error">{index.message}</p>}
      {index.state === 'ready' && (
        <Results index={index.data} catalog={catalog} query={query} brand={brand} machineId={machineId} sort={sort} />
      )}
    </>
  )
}

function SkeletonList() {
  return (
    <ul className="song-list" aria-busy="true" aria-label="載入中">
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
      normalize([s.title, s.artist, s.album, s.tags.join(' '), s.lyrics_hint, s.lyrics, s.notes].join('\n')).includes(q)
    return index.songs.filter((s) => matchesFilter(s) && matchesQuery(s)).sort(SORTERS[sort])
  }, [index, query, brand, machineId, sort, availableOn, machineBrand])

  if (index.songs.length === 0) {
    return (
      <div className="empty">
        <Icon name="music" size={40} />
        <p>還沒有歌。把會唱的歌加進來，下次點歌就不用想了。</p>
        <Link to="/new" className="button primary">
          <Icon name="plus" /> 新增第一首
        </Link>
      </div>
    )
  }
  if (songs.length === 0) {
    return (
      <div className="empty">
        <Icon name="search" size={40} />
        <p>沒有符合條件的歌</p>
        {brand !== 'all' && <p className="small muted">只會列出標記為「有收錄」的歌</p>}
      </div>
    )
  }

  return (
    <>
    <p className="count small muted">{songs.length} 首</p>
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

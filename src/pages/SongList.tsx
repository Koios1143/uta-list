import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSongIndex, type Catalog, type SongIndex } from '../api'
import { normalize } from '../lib/normalize'
import { useLoad } from '../lib/useLoad'
import Artwork from '../components/Artwork'
import { BRAND_LABEL, formatKey, type Brand, type Song } from '../types'

type MachineFilter = { kind: 'all' } | { kind: 'brand'; brand: Brand } | { kind: 'machine'; id: number }
type SortKey = 'recent' | 'title' | 'artist'

const SORTERS: Record<SortKey, (a: Song, b: Song) => number> = {
  recent: (a, b) => b.created_at.localeCompare(a.created_at),
  title: (a, b) => a.title.localeCompare(b.title, 'ja'),
  artist: (a, b) => a.artist.localeCompare(b.artist, 'ja') || a.title.localeCompare(b.title, 'ja'),
}

function encodeFilter(f: MachineFilter): string {
  return f.kind === 'all' ? 'all' : f.kind === 'brand' ? `brand:${f.brand}` : `machine:${f.id}`
}

function decodeFilter(v: string): MachineFilter {
  const [kind, arg] = v.split(':')
  if (kind === 'brand') return { kind: 'brand', brand: arg as Brand }
  if (kind === 'machine') return { kind: 'machine', id: Number(arg) }
  return { kind: 'all' }
}

export default function SongList({ catalog }: { catalog: Catalog }) {
  const [index] = useLoad(fetchSongIndex, [])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<MachineFilter>({ kind: 'all' })
  const [sort, setSort] = useState<SortKey>('recent')

  if (index.state === 'loading') return <p className="muted">載入中…</p>
  if (index.state === 'error') return <p className="error">{index.message}</p>

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          placeholder="歌名、歌手、專輯、標籤、記得的歌詞…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="row">
          <select value={encodeFilter(filter)} onChange={(e) => setFilter(decodeFilter(e.target.value))}>
            <option value="all">所有機台</option>
            {(['dam', 'joysound'] as const).map((brand) => (
              <optgroup key={brand} label={BRAND_LABEL[brand]}>
                <option value={`brand:${brand}`}>{BRAND_LABEL[brand]}（任一機種）</option>
                {catalog.machines
                  .filter((m) => m.brand === brand)
                  .map((m) => (
                    <option key={m.id} value={`machine:${m.id}`}>{m.name}</option>
                  ))}
              </optgroup>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="recent">最近新增</option>
            <option value="title">歌名</option>
            <option value="artist">歌手</option>
          </select>
        </div>
      </div>
      <Results index={index.data} catalog={catalog} query={query} filter={filter} sort={sort} />
    </>
  )
}

function Results(props: { index: SongIndex; catalog: Catalog; query: string; filter: MachineFilter; sort: SortKey }) {
  const { index, catalog, query, filter, sort } = props

  const machineBrand = useMemo(() => new Map(catalog.machines.map((m) => [m.id, m.brand])), [catalog])
  const systemName = useMemo(() => new Map(catalog.scoringSystems.map((s) => [s.id, s.name])), [catalog])

  const availableOn = useMemo(() => {
    const map = new Map<string, Set<number>>()
    for (const a of index.availability) {
      if (a.status !== 'yes') continue
      if (!map.has(a.song_id)) map.set(a.song_id, new Set())
      map.get(a.song_id)!.add(a.machine_id)
    }
    return map
  }, [index])

  const bestBySong = useMemo(() => {
    const map = new Map<string, typeof index.best>()
    for (const b of index.best) map.set(b.song_id, [...(map.get(b.song_id) ?? []), b])
    for (const list of map.values()) list.sort((a, b) => b.times_sung - a.times_sung)
    return map
  }, [index])

  const songs = useMemo(() => {
    const q = normalize(query)
    const matchesFilter = (s: Song) => {
      if (filter.kind === 'all') return true
      const ids = availableOn.get(s.id)
      if (!ids) return false
      if (filter.kind === 'machine') return ids.has(filter.id)
      return [...ids].some((id) => machineBrand.get(id) === filter.brand)
    }
    const matchesQuery = (s: Song) =>
      !q ||
      normalize([s.title, s.artist, s.album, s.tags.join(' '), s.lyrics_hint, s.lyrics, s.notes].join('\n')).includes(q)
    return index.songs.filter((s) => matchesFilter(s) && matchesQuery(s)).sort(SORTERS[sort])
  }, [index, query, filter, sort, availableOn, machineBrand])

  if (index.songs.length === 0) {
    return (
      <p className="muted center">
        還沒有歌。<Link to="/new">新增第一首</Link>
      </p>
    )
  }
  if (songs.length === 0) return <p className="muted center">沒有符合條件的歌</p>

  return (
    <ul className="song-list">
      {songs.map((s) => (
        <li key={s.id}>
          <Link to={`/song/${s.id}`} className="song-row">
            <Artwork url={s.artwork_url} size={64} />
            <div className="song-meta">
              <strong>{s.title}</strong>
              <span className="muted">{s.artist}</span>
              <span className="muted small">
                {[s.album, s.release_year].filter(Boolean).join(' · ')}
              </span>
            </div>
            <div className="song-side">
              <span className="chip">Key {formatKey(s.key_shift)}</span>
              {(bestBySong.get(s.id) ?? []).slice(0, 2).map((b) => (
                <span key={b.scoring_system_id} className="chip score" title={systemName.get(b.scoring_system_id)}>
                  {b.best_score.toFixed(3)}
                </span>
              ))}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

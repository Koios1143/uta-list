import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  addScore,
  deleteScore,
  deleteSong,
  fetchSongDetail,
  setAvailability,
  type Catalog,
  type SongDetail,
} from '../api'
import Artwork from '../components/Artwork'
import ScoreTrend from '../components/ScoreTrend'
import { karaokeSearchUrl } from '../lib/karaokeLinks'
import { useLoad } from '../lib/useLoad'
import { BRAND_LABEL, formatKey, type AvailabilityStatus, type ScoreEntry } from '../types'

export default function SongDetailPage({ catalog }: { catalog: Catalog }) {
  const { id } = useParams()
  const [detail, reload] = useLoad(() => fetchSongDetail(id!), [id])

  if (detail.state === 'loading') return <p className="muted">載入中…</p>
  if (detail.state === 'error') return <p className="error">{detail.message}</p>
  return <Detail detail={detail.data} catalog={catalog} reload={reload} />
}

function Detail({ detail, catalog, reload }: { detail: SongDetail; catalog: Catalog; reload: () => void }) {
  const { song } = detail
  const navigate = useNavigate()

  async function remove() {
    if (!confirm(`確定刪除「${song.title}」？分數紀錄也會一起刪除。`)) return
    await deleteSong(song.id)
    navigate('/', { replace: true })
  }

  return (
    <>
      <section className="card hero">
        <Artwork url={song.artwork_url} size={140} />
        <div className="grow">
          <h1>{song.title}</h1>
          <p>{song.artist}</p>
          <p className="muted small">{[song.album, song.release_year].filter(Boolean).join(' · ')}</p>
          <p>
            <span className="chip">Key {formatKey(song.key_shift)}</span>
            {song.tags.map((t) => (
              <span key={t} className="chip tag">{t}</span>
            ))}
          </p>
          {song.key_note && <p className="small">{song.key_note}</p>}
        </div>
      </section>

      {(song.preview_url || song.youtube_url) && (
        <section className="card">
          {song.preview_url && <audio controls preload="none" src={song.preview_url} />}
          {song.youtube_url && (
            <p><a href={song.youtube_url} target="_blank" rel="noreferrer">▶ YouTube</a></p>
          )}
        </section>
      )}

      {(song.lyrics_hint || song.notes) && (
        <section className="card">
          {song.lyrics_hint && <p>🎵 {song.lyrics_hint}</p>}
          {song.notes && <p className="pre">{song.notes}</p>}
        </section>
      )}

      <AvailabilityPanel detail={detail} catalog={catalog} reload={reload} />
      <ScoresPanel detail={detail} catalog={catalog} reload={reload} />

      <div className="row end">
        <button className="danger" onClick={remove}>刪除</button>
        <Link className="button" to={`/song/${song.id}/edit`}>編輯</Link>
      </div>
    </>
  )
}

const STATUS_LABEL: Record<AvailabilityStatus, string> = { yes: '有', no: '無', unknown: '?' }

function AvailabilityPanel({ detail, catalog, reload }: { detail: SongDetail; catalog: Catalog; reload: () => void }) {
  const { song } = detail
  const statusOf = new Map(detail.availability.map((a) => [a.machine_id, a.status]))

  async function update(machineId: number, status: AvailabilityStatus) {
    await setAvailability(song.id, machineId, status)
    reload()
  }

  return (
    <section className="card">
      <h2>收錄狀況</h2>
      {(['dam', 'joysound'] as const).map((brand) => (
        <div key={brand} className="brand-block">
          <div className="row between">
            <strong>{BRAND_LABEL[brand]}</strong>
            <a href={karaokeSearchUrl(brand, song.title, song.artist)} target="_blank" rel="noreferrer">
              到官網查詢 ↗
            </a>
          </div>
          {catalog.machines
            .filter((m) => m.brand === brand)
            .map((m) => {
              const current = statusOf.get(m.id) ?? 'unknown'
              return (
                <div key={m.id} className="row between machine-row">
                  <span>{m.name}</span>
                  <div className="segmented">
                    {(['yes', 'no', 'unknown'] as const).map((s) => (
                      <button
                        key={s}
                        className={current === s ? `on ${s}` : ''}
                        onClick={() => current !== s && update(m.id, s)}
                      >
                        {STATUS_LABEL[s]}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
        </div>
      ))}
    </section>
  )
}

function ScoresPanel({ detail, catalog, reload }: { detail: SongDetail; catalog: Catalog; reload: () => void }) {
  const machineName = new Map(catalog.machines.map((m) => [m.id, m.name]))
  const bySystem = new Map<number, ScoreEntry[]>()
  for (const s of detail.scores) bySystem.set(s.scoring_system_id, [...(bySystem.get(s.scoring_system_id) ?? []), s])

  async function remove(id: string) {
    if (!confirm('刪除這筆分數？')) return
    await deleteScore(id)
    reload()
  }

  return (
    <section className="card">
      <h2>分數</h2>
      {bySystem.size === 0 && <p className="muted">還沒有紀錄</p>}
      {catalog.scoringSystems
        .filter((sys) => bySystem.has(sys.id))
        .map((sys) => {
          const entries = bySystem.get(sys.id)!
          const best = Math.max(...entries.map((e) => e.score))
          return (
            <div key={sys.id} className="score-block">
              <div className="row between">
                <strong>{BRAND_LABEL[sys.brand]} {sys.name}</strong>
                <span className="best">最高 {best.toFixed(3)}</span>
              </div>
              {entries.length > 1 && <ScoreTrend entries={entries} />}
              <ul className="score-list">
                {[...entries].reverse().map((e) => (
                  <li key={e.id} className={e.score === best ? 'is-best' : ''}>
                    <span className="small muted">{e.sung_at}</span>
                    <span className="score-num">{e.score.toFixed(3)}</span>
                    <span className="small">Key {formatKey(e.key_shift)}</span>
                    <span className="small muted grow">
                      {[e.machine_id ? machineName.get(e.machine_id) : null, e.memo].filter(Boolean).join(' · ')}
                    </span>
                    <button className="link small" onClick={() => remove(e.id)}>✕</button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      <AddScoreForm detail={detail} catalog={catalog} onAdded={reload} />
    </section>
  )
}

function AddScoreForm({ detail, catalog, onAdded }: { detail: SongDetail; catalog: Catalog; onAdded: () => void }) {
  const last = detail.scores.at(-1)
  const [systemId, setSystemId] = useState(last?.scoring_system_id ?? catalog.scoringSystems[0]?.id ?? 0)
  const [machineId, setMachineId] = useState<number | null>(last?.machine_id ?? null)
  const [score, setScore] = useState('')
  const [keyShift, setKeyShift] = useState(detail.song.key_shift)
  const [sungAt, setSungAt] = useState(() => new Date().toLocaleDateString('sv'))
  const [memo, setMemo] = useState('')
  const [error, setError] = useState<string | null>(null)

  const system = catalog.scoringSystems.find((s) => s.id === systemId)
  const machines = catalog.machines.filter((m) => m.brand === system?.brand)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = Number(score)
    if (!system || !Number.isFinite(value) || value < 0 || value > system.max_score) {
      setError(`分數需在 0 到 ${system?.max_score ?? 100} 之間`)
      return
    }
    setError(null)
    try {
      await addScore({
        song_id: detail.song.id,
        scoring_system_id: system.id,
        machine_id: machines.some((m) => m.id === machineId) ? machineId : null,
        score: value,
        key_shift: keyShift,
        sung_at: sungAt,
        memo,
      })
      setScore('')
      setMemo('')
      onAdded()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <form className="add-score" onSubmit={submit}>
      <h3>新增分數</h3>
      <div className="row wrap">
        <select value={systemId} onChange={(e) => setSystemId(Number(e.target.value))}>
          {catalog.scoringSystems.map((s) => (
            <option key={s.id} value={s.id}>{BRAND_LABEL[s.brand]} {s.name}</option>
          ))}
        </select>
        <select value={machineId ?? ''} onChange={(e) => setMachineId(e.target.value ? Number(e.target.value) : null)}>
          <option value="">機種（可略）</option>
          {machines.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      </div>
      <div className="row wrap">
        <input
          className="narrow"
          type="number"
          inputMode="decimal"
          step="0.001"
          placeholder="分數"
          value={score}
          onChange={(e) => setScore(e.target.value)}
          required
        />
        <label className="inline">
          Key
          <select value={keyShift} onChange={(e) => setKeyShift(Number(e.target.value))}>
            {Array.from({ length: 15 }, (_, i) => i - 7).map((k) => (
              <option key={k} value={k}>{formatKey(k)}</option>
            ))}
          </select>
        </label>
        <input type="date" value={sungAt} onChange={(e) => setSungAt(e.target.value)} required />
      </div>
      <input placeholder="備註（可略）" value={memo} onChange={(e) => setMemo(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <div className="row end">
        <button className="primary">新增</button>
      </div>
    </form>
  )
}

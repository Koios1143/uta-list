import { useEffect, useState, type FormEvent } from 'react'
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
import Icon from '../components/Icon'
import { browsePath } from '../lib/browse'
import KeyBadge from '../components/KeyBadge'
import KeyStepper from '../components/KeyStepper'
import ScoreTrend from '../components/ScoreTrend'
import { autoCheckAvailability, describeLookup } from '../lib/karaokeAvailability'
import { karaokeSearchUrl } from '../lib/karaokeLinks'
import type { KaraokeLookup } from '../lib/karaoke'
import { useLoad } from '../lib/useLoad'
import { BRAND_LABEL, formatKey, type AvailabilityStatus, type Brand, type ScoreEntry } from '../types'

export default function SongDetailPage({ catalog }: { catalog: Catalog }) {
  const { id } = useParams()
  const [detail, reload] = useLoad(() => fetchSongDetail(id!), [id])

  if (detail.state === 'loading') return <div className="card hero skeleton" aria-busy="true" aria-label="載入中" />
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
        <Artwork url={song.artwork_url} size={128} />
        <div className="hero-text">
          <h1>{song.title}</h1>
          {song.artist && (
            <Link className="hero-artist hero-link" to={browsePath('artist', song)}>
              {song.artist}
              <Icon name="chevron" size={16} />
            </Link>
          )}
          <p className="muted small hero-sub">
            {song.album && (
              <Link className="hero-link" to={browsePath('album', song)}>
                {song.album}
                <Icon name="chevron" size={14} />
              </Link>
            )}
            {song.release_year && <span>{song.release_year}</span>}
          </p>
          {song.tags.length > 0 && (
            <p className="tags">
              {song.tags.map((t) => (
                <span key={t} className="chip">{t}</span>
              ))}
            </p>
          )}
        </div>
        <div className="hero-key">
          <KeyBadge shift={song.key_shift} large />
        </div>
        <Link className="icon-button edit-button" to={`/song/${song.id}/edit`} aria-label="編輯歌曲">
          <Icon name="pencil" />
        </Link>
      </section>

      {(song.preview_url || song.notes) && (
        <section className="card stack">
          {song.preview_url && <audio controls preload="none" src={song.preview_url} aria-label="試聽" />}
          {song.notes && <p className="pre muted">{song.notes}</p>}
        </section>
      )}

      <ScoresPanel detail={detail} catalog={catalog} reload={reload} />

      {song.lyrics && (
        <details className="card disclosure lyrics">
          <summary>
            <h2>歌詞</h2>
            <Icon name="chevron" />
          </summary>
          <p className="pre">{song.lyrics}</p>
        </details>
      )}

      <AvailabilityPanel detail={detail} catalog={catalog} />

      <div className="row end">
        <button className="danger ghost" onClick={remove}>
          <Icon name="trash" /> 刪除這首歌
        </button>
      </div>
    </>
  )
}

const STATUS_LABEL: Record<AvailabilityStatus, string> = { yes: '有', no: '無', unknown: '未確認' }

type AutoState = { state: 'idle' } | { state: 'checking' } | { state: 'done'; lookup: KaraokeLookup } | { state: 'error'; message: string }

function AvailabilityPanel({ detail, catalog }: { detail: SongDetail; catalog: Catalog }) {
  const { song } = detail
  // 先更新畫面再寫入，點選時不用等伺服器；失敗時還原。
  const [statusOf, setStatusOf] = useState(() => new Map(detail.availability.map((a) => [a.machine_id, a.status])))
  const [error, setError] = useState<string | null>(null)
  // 某個品牌完全沒有紀錄（剛新增、舊歌，或上次查詢出錯沒寫入）時，打開歌曲自動補查那個品牌，不動另一個品牌已有的標記。
  const [unchecked] = useState(() =>
    (['dam', 'joysound'] as const).filter(
      (brand) => !catalog.machines.some((m) => m.brand === brand && detail.availability.some((a) => a.machine_id === m.id)),
    ),
  )
  const [auto, setAuto] = useState<AutoState>(() => (unchecked.length ? { state: 'checking' } : { state: 'idle' }))

  function check(brands?: Brand[], fresh = false) {
    return autoCheckAvailability(song, brands, { fresh }).then(
      ({ lookup, statuses }) => {
        setStatusOf((prev) => new Map([...prev, ...statuses]))
        setAuto({ state: 'done', lookup })
      },
      (err: Error) => setAuto({ state: 'error', message: err.message }),
    )
  }

  function recheck() {
    setAuto({ state: 'checking' })
    check(undefined, true)
  }

  useEffect(() => {
    if (unchecked.length) check(unchecked)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在打開歌曲時判斷一次
  }, [])

  async function update(machineId: number, status: AvailabilityStatus) {
    const previous = statusOf
    setStatusOf(new Map(previous).set(machineId, status))
    setError(null)
    try {
      await setAvailability(song.id, machineId, status)
    } catch (err) {
      setStatusOf(previous)
      setError((err as Error).message)
    }
  }

  const summary = (['dam', 'joysound'] as const)
    .map((brand) => {
      const machines = catalog.machines.filter((m) => m.brand === brand)
      const yes = machines.filter((m) => statusOf.get(m.id) === 'yes').length
      const known = machines.some((m) => (statusOf.get(m.id) ?? 'unknown') !== 'unknown')
      return `${BRAND_LABEL[brand]} ${yes ? `${yes} 台有` : known ? '無' : '未確認'}`
    })
    .join(' · ')

  return (
    <details className="card disclosure">
      <summary>
        <h2>收錄狀況</h2>
        <span className="small muted summary-text">{auto.state === 'checking' ? '正在查詢官網…' : summary}</span>
        <Icon name="chevron" />
      </summary>
      {error && <p className="error">{error}</p>}
      <div className="row between auto-check">
        <span className="small muted" aria-live="polite">
          {auto.state === 'checking' && '正在查詢 DAM 與 JOYSOUND 官網…'}
          {auto.state === 'error' && <span className="error">{auto.message}</span>}
          {auto.state === 'done' && '已依官網結果更新'}
          {auto.state === 'idle' && '可以手動標記，或重新向官網查詢'}
        </span>
        <button type="button" className="ghost" disabled={auto.state === 'checking'} onClick={recheck}>
          重新查詢官網
        </button>
      </div>
      {(['dam', 'joysound'] as const).map((brand) => {
        const result = auto.state === 'done' ? auto.lookup[brand] : null
        return (
          <div key={brand} className="brand-block">
            <div className="row between">
              <strong>{BRAND_LABEL[brand]}</strong>
              <a
                className="text-link"
                href={result?.status === 'found' ? result.url : karaokeSearchUrl(brand, song.title, song.artist)}
                target="_blank"
                rel="noreferrer"
              >
                {result?.status === 'found' ? '官網歌曲頁' : '到官網查詢'} <Icon name="external" size={14} />
              </a>
            </div>
            {result && result.status !== 'found' && <p className="small muted">{describeLookup(brand, result)}</p>}
          {result?.status === 'not_found' && result.debug && <pre className="lookup-debug">{result.debug}</pre>}
            {catalog.machines
              .filter((m) => m.brand === brand)
              .map((m) => {
                const current = statusOf.get(m.id) ?? 'unknown'
                return (
                  <div key={m.id} className="machine-row">
                    <span>{m.name}</span>
                    <div className="segmented" role="group" aria-label={`${m.name} 收錄狀況`}>
                      {(['yes', 'no', 'unknown'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={current === s}
                          className={s}
                          onClick={() => current !== s && update(m.id, s)}
                        >
                          {s === 'unknown' ? '?' : STATUS_LABEL[s]}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
          </div>
        )
      })}
    </details>
  )
}

function ScoresPanel({ detail, catalog, reload }: { detail: SongDetail; catalog: Catalog; reload: () => void }) {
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
      {bySystem.size === 0 && <p className="muted small">還沒有紀錄。唱完把分數記下來，就能看到進步。</p>}
      {catalog.scoringSystems
        .filter((sys) => bySystem.has(sys.id))
        .map((sys) => {
          const entries = bySystem.get(sys.id)!
          const best = Math.max(...entries.map((e) => e.score))
          return (
            <div key={sys.id} className="score-block">
              <div className="row between">
                <span className="system-name">
                  <span className="score-brand">{BRAND_LABEL[sys.brand]}</span> {sys.name}
                </span>
                <span className="best">
                  <Icon name="trophy" size={16} /> {best.toFixed(3)}
                </span>
              </div>
              {entries.length > 1 && <ScoreTrend entries={entries} />}
              <ul className="score-list">
                {[...entries].reverse().map((e) => (
                  <li key={e.id} className={e.score === best ? 'is-best' : ''}>
                    <span className="small muted">{e.sung_at}</span>
                    <span className="score-num">{e.score.toFixed(3)}</span>
                    <span className="small">Key {formatKey(e.key_shift)}</span>
                    <span className="small muted grow">{e.memo}</span>
                    <button className="icon-button subtle" aria-label={`刪除 ${e.sung_at} 的 ${e.score} 分`} onClick={() => remove(e.id)}>
                      <Icon name="x" size={18} />
                    </button>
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
  const lastSystem = catalog.scoringSystems.find((s) => s.id === detail.scores.at(-1)?.scoring_system_id)
  const [brand, setBrand] = useState<Brand>(lastSystem?.brand ?? 'dam')
  const systems = catalog.scoringSystems.filter((s) => s.brand === brand)
  const [systemId, setSystemId] = useState(lastSystem?.id ?? systems[0]?.id ?? 0)
  const [score, setScore] = useState('')
  const [keyShift, setKeyShift] = useState(detail.song.key_shift)
  const [sungAt, setSungAt] = useState(() => new Date().toLocaleDateString('sv'))
  const [memo, setMemo] = useState('')
  const [error, setError] = useState<string | null>(null)

  const system = systems.find((s) => s.id === systemId)

  function chooseBrand(next: Brand) {
    setBrand(next)
    setSystemId(catalog.scoringSystems.find((s) => s.brand === next)?.id ?? 0)
  }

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
      <div className="segmented brand-picker" role="group" aria-label="機台品牌">
        {(['dam', 'joysound'] as const).map((b) => (
          <button key={b} type="button" aria-pressed={brand === b} onClick={() => chooseBrand(b)}>
            {BRAND_LABEL[b]}
          </button>
        ))}
      </div>
      <label>
        採點
        <select value={systemId} onChange={(e) => setSystemId(Number(e.target.value))}>
          {systems.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <div className="grid-2">
        <label>
          分數
          <input
            className="score-input"
            type="number"
            inputMode="decimal"
            step="0.001"
            min={0}
            max={system?.max_score ?? 100}
            placeholder="例：91.234"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            required
          />
        </label>
        <label>
          日期
          <input type="date" value={sungAt} onChange={(e) => setSungAt(e.target.value)} required />
        </label>
      </div>
      <div className="field">
        <span className="field-label">當時的 Key</span>
        <KeyStepper value={keyShift} onChange={setKeyShift} />
      </div>
      <label>
        備註（可略）
        <input value={memo} onChange={(e) => setMemo(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="primary block">
        <Icon name="plus" /> 記錄分數
      </button>
    </form>
  )
}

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
import { HeartIcon, HeartTypePicker } from '../components/HeartType'
import Icon from '../components/Icon'
import { LevelMeter, StarRating, StarsView, VibratoIcon, VibratoPicker } from '../components/ScoreMeters'
import { browsePath } from '../lib/browse'
import KeyBadge from '../components/KeyBadge'
import KeyStepper from '../components/KeyStepper'
import ScoreTrend from '../components/ScoreTrend'
import { msg } from '../lib/i18n'
import { autoCheckAvailability, describeLookup } from '../lib/karaokeAvailability'
import { karaokeSearchUrl } from '../lib/karaokeLinks'
import type { KaraokeLookup } from '../lib/karaoke'
import { formatField, parseDetails, scoreGroups, type ScoreField, type ScoreGroup } from '../lib/scoreFields'
import { useLoad } from '../lib/useLoad'
import { BRAND_LABEL, formatKey, type AvailabilityStatus, type Brand, type ScoreEntry } from '../types'

export default function SongDetailPage({ catalog }: { catalog: Catalog }) {
  const { id } = useParams()
  const [detail, reload] = useLoad(() => fetchSongDetail(id!), [id])

  if (detail.state === 'loading') return <div className="card hero skeleton" aria-busy="true" aria-label={msg.loading} />
  if (detail.state === 'error') return <p className="error">{detail.message}</p>
  return <Detail detail={detail.data} catalog={catalog} reload={reload} />
}

function Detail({ detail, catalog, reload }: { detail: SongDetail; catalog: Catalog; reload: () => void }) {
  const { song } = detail
  const navigate = useNavigate()

  async function remove() {
    if (!confirm(msg.confirmDeleteSong(song.title))) return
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
        <Link className="icon-button edit-button" to={`/song/${song.id}/edit`} aria-label={msg.editSong}>
          <Icon name="pencil" />
        </Link>
      </section>

      {(song.preview_url || song.notes) && (
        <section className="card stack">
          {song.preview_url && <audio controls preload="none" src={song.preview_url} aria-label={msg.preview} />}
          {song.notes && <p className="pre muted">{song.notes}</p>}
        </section>
      )}

      <ScoresPanel detail={detail} catalog={catalog} reload={reload} />

      {song.lyrics && (
        <details className="card disclosure lyrics">
          <summary>
            <h2>{msg.lyrics}</h2>
            <Icon name="chevron" />
          </summary>
          <p className="pre">{song.lyrics}</p>
        </details>
      )}

      <AvailabilityPanel detail={detail} catalog={catalog} />

      <div className="row end">
        <button className="danger ghost" onClick={remove}>
          <Icon name="trash" /> {msg.deleteSong}
        </button>
      </div>
    </>
  )
}

type AutoState = { state: 'idle' } | { state: 'checking' } | { state: 'done'; lookup: KaraokeLookup } | { state: 'error'; message: string }

function AvailabilityPanel({ detail, catalog }: { detail: SongDetail; catalog: Catalog }) {
  const { song } = detail
  // 先更新畫面再寫入，點選時不用等伺服器；失敗時還原。
  const [statusOf, setStatusOf] = useState(() => new Map(detail.availability.map((a) => [a.machine_id, a.status])))
  const [error, setError] = useState<string | null>(null)
  // 有機台還沒有紀錄（剛新增、舊歌、新加的機台，或上次查詢出錯沒寫入）時，打開歌曲自動補查，只寫入這些機台。
  const [unchecked] = useState(() =>
    catalog.machines.filter((m) => !detail.availability.some((a) => a.machine_id === m.id)).map((m) => m.id),
  )
  const [auto, setAuto] = useState<AutoState>(() => (unchecked.length ? { state: 'checking' } : { state: 'idle' }))

  function check(machineIds?: number[], fresh = false) {
    return autoCheckAvailability(song, { machineIds, fresh }).then(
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
      return `${BRAND_LABEL[brand]} ${yes ? msg.machinesAvailable(yes) : known ? msg.statusNo : msg.statusUnknown}`
    })
    .join(' · ')

  return (
    <details className="card disclosure">
      <summary>
        <h2>{msg.availability}</h2>
        <span className="small muted summary-text">{auto.state === 'checking' ? msg.checkingShort : summary}</span>
        <Icon name="chevron" />
      </summary>
      {error && <p className="error">{error}</p>}
      <div className="row between auto-check">
        <span className="small muted" aria-live="polite">
          {auto.state === 'checking' && msg.checking}
          {auto.state === 'error' && <span className="error">{auto.message}</span>}
          {auto.state === 'done' && msg.checked}
          {auto.state === 'idle' && msg.checkIdle}
        </span>
        <button type="button" className="ghost" disabled={auto.state === 'checking'} onClick={recheck}>
          {msg.recheck}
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
                {result?.status === 'found' ? msg.officialSongPage : msg.officialSearch} <Icon name="external" size={14} />
              </a>
            </div>
            {result && result.status !== 'found' && <p className="small muted">{describeLookup(brand, result)}</p>}
            {catalog.machines
              .filter((m) => m.brand === brand)
              .map((m) => {
                const current = statusOf.get(m.id) ?? 'unknown'
                return (
                  <div key={m.id} className="machine-row">
                    <span>{m.name}</span>
                    <div className="segmented" role="group" aria-label={msg.machineAvailability(m.name)}>
                      {(['yes', 'no', 'unknown'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={current === s}
                          className={s}
                          onClick={() => current !== s && update(m.id, s)}
                        >
                          {{ yes: msg.statusYes, no: msg.statusNo, unknown: '?' }[s]}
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
    if (!confirm(msg.confirmDeleteScore)) return
    await deleteScore(id)
    reload()
  }

  return (
    <section className="card">
      <h2>{msg.scores}</h2>
      {bySystem.size === 0 && <p className="muted small">{msg.noScores}</p>}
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
                    <div className="score-row">
                      <span className="small muted">{e.sung_at}</span>
                      <span className="score-num">{e.score.toFixed(3)}</span>
                      <span className="small">{msg.key(formatKey(e.key_shift))}</span>
                      <span className="small muted grow">{e.memo}</span>
                      <button className="icon-button subtle" aria-label={msg.deleteScore(e.sung_at, e.score)} onClick={() => remove(e.id)}>
                        <Icon name="x" size={18} />
                      </button>
                    </div>
                    <ScoreDetailsView groups={scoreGroups(sys.name)} entry={e} />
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

// 按鈕上省略共同的前綴：精密採点Ai Heart → Ai Heart、スマホで分析採点AI＋ → スマホ AI＋。
function shortSystemName(name: string): string {
  const short = name.replace(/^精密採点|^分析採点/, '').replace(/^スマホで分析採点/, 'スマホ ').trim()
  return short || name
}

function ScoreDetailsView({ groups, entry }: { groups: ScoreGroup[]; entry: ScoreEntry }) {
  const shown = groups
    .map((g) => ({ ...g, fields: g.fields.filter((f) => entry.details?.[f.key] !== undefined) }))
    .filter((g) => g.fields.length > 0)
  if (shown.length === 0) return null
  return (
    <details className="score-details">
      <summary className="small">{msg.scoreDetails}</summary>
      {shown.map((g, i) => (
        <div key={i} className="score-details-group">
          {g.title && <h4>{g.title}</h4>}
          <dl>
            {g.fields.map((f) => (
              <div key={f.key} className={f.kind === 'text' ? 'wide' : undefined}>
                <dt>{f.label}</dt>
                <dd>
                  {f.kind === 'heart' && <HeartIcon type={String(entry.details[f.key])} size={18} />}
                  {f.kind === 'vibrato' && <VibratoIcon type={String(entry.details[f.key])} size={28} />}
                  {f.kind === 'stars' && <StarsView value={Number(entry.details[f.key])} max={f.max} />}
                  {formatField(f, entry.details[f.key])}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </details>
  )
}

function DetailInput({ field, value, onChange }: { field: ScoreField; value: string; onChange: (v: string) => void }) {
  switch (field.kind) {
    case 'number':
      return (
        <input
          type="number"
          inputMode="decimal"
          min={field.min}
          max={field.max}
          step={field.step}
          placeholder={`0–${field.max}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'count':
      return <input type="number" inputMode="numeric" min={0} step={1} placeholder={msg.times} value={value} onChange={(e) => onChange(e.target.value)} />
    case 'stars':
      return <StarRating label={field.label} max={field.max} value={value} onChange={onChange} />
    case 'level':
      return <LevelMeter field={field} value={value} onChange={onChange} />
    case 'vibrato':
      return <VibratoPicker field={field} value={value} onChange={onChange} />
    case 'heart':
      return <HeartTypePicker options={field.options} value={value} onChange={onChange} />
    case 'text':
      return <textarea rows={2} value={value} onChange={(e) => onChange(e.target.value)} />
  }
}

function AddScoreForm({ detail, catalog, onAdded }: { detail: SongDetail; catalog: Catalog; onAdded: () => void }) {
  const lastSystem = catalog.scoringSystems.find((s) => s.id === detail.scores.at(-1)?.scoring_system_id)
  const [brand, setBrand] = useState<Brand>(lastSystem?.brand ?? 'dam')
  const systems = catalog.scoringSystems.filter((s) => s.brand === brand)
  const [systemId, setSystemId] = useState(lastSystem?.id ?? systems[0]?.id ?? 0)
  const [score, setScore] = useState('')
  const [keyShift, setKeyShift] = useState(detail.song.key_shift)
  const [sungAt, setSungAt] = useState(() => new Date().toLocaleDateString('sv'))
  // 換採點方案時保留同名項目的輸入，送出時只取目前方案有的項目。
  const [detailInput, setDetailInput] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const system = systems.find((s) => s.id === systemId)
  const groups = scoreGroups(system?.name ?? '')

  function chooseBrand(next: Brand) {
    setBrand(next)
    setSystemId(catalog.scoringSystems.find((s) => s.brand === next)?.id ?? 0)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = Number(score)
    if (!system || !Number.isFinite(value) || value < 0 || value > system.max_score) {
      setError(msg.scoreOutOfRange(system?.max_score ?? 100))
      return
    }
    const parsed = parseDetails(groups, detailInput)
    if ('error' in parsed) {
      setError(parsed.error)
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
        memo: '',
        details: parsed.details,
      })
      setScore('')
      setDetailInput({})
      onAdded()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <form className="add-score" onSubmit={submit}>
      <h3>{msg.addScore}</h3>
      <div className="segmented brand-picker" role="group" aria-label={msg.brandGroup}>
        {(['dam', 'joysound'] as const).map((b) => (
          <button key={b} type="button" aria-pressed={brand === b} onClick={() => chooseBrand(b)}>
            {BRAND_LABEL[b]}
          </button>
        ))}
      </div>
      <div className="field">
        <span className="field-label">{msg.scoringSystem}</span>
        <div className="system-picker" role="group" aria-label={msg.scoringSystem}>
          {systems.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === systemId} aria-label={s.name} onClick={() => setSystemId(s.id)}>
              {shortSystemName(s.name)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid-2">
        <label>
          {msg.score}
          <input
            className="score-input"
            type="number"
            inputMode="decimal"
            step="0.001"
            min={0}
            max={system?.max_score ?? 100}
            placeholder={msg.scoreHint}
            value={score}
            onChange={(e) => setScore(e.target.value)}
            required
          />
        </label>
        <label>
          {msg.date}
          <input type="date" value={sungAt} onChange={(e) => setSungAt(e.target.value)} required />
        </label>
      </div>
      <div className="field">
        <span className="field-label">{msg.keyAtTheTime}</span>
        <KeyStepper value={keyShift} onChange={setKeyShift} />
      </div>
      <details className="score-details-form">
        <summary>{msg.scoreDetailsOptional}</summary>
        {groups.map((g, i) => (
          <fieldset key={i}>
            {g.title && <legend>{g.title}</legend>}
            <div className="detail-grid">
              {g.fields.map((f) => {
                const input = (
                  <DetailInput
                    field={f}
                    value={detailInput[f.key] ?? ''}
                    onChange={(v) => setDetailInput((prev) => ({ ...prev, [f.key]: v }))}
                  />
                )
                // 按鈕組包在 <label> 裡點標題會誤選第一個按鈕，所以用一般區塊。
                if (f.kind === 'heart' || f.kind === 'vibrato' || f.kind === 'level' || f.kind === 'stars')
                  return (
                    <div key={f.key} className="wide field">
                      <span className="field-label">{f.label}</span>
                      {input}
                    </div>
                  )
                return (
                  <label key={f.key} className={f.kind === 'text' ? 'wide' : undefined}>
                    {f.label}
                    {f.kind === 'number' && f.unit && <span className="muted small"> {f.unit.startsWith('/') ? f.unit : `(${f.unit})`}</span>}
                    {input}
                  </label>
                )
              })}
            </div>
          </fieldset>
        ))}
      </details>
      {error && <p className="error">{error}</p>}
      <button className="primary block">
        <Icon name="plus" /> {msg.recordScore}
      </button>
    </form>
  )
}

import {
  DAM_BOX_DEPTHS,
  DAM_BOX_SPEEDS,
  DAM_SHAPE_TYPES,
  JOY_DEPTHS,
  JOY_SPEEDS,
  damBoxType,
  joyType,
  type ScoreField,
} from '../lib/scoreFields'
import { msg } from '../lib/i18n'
import Icon from './Icon'

type LevelField = Extract<ScoreField, { kind: 'level' }>
type VibratoField = Extract<ScoreField, { kind: 'vibrato' }>

// ---------- 波形圖示 ----------

type Shape = 'box' | 'rise' | 'fall' | 'shrink' | 'grow' | 'diamond' | 'flat'

// speed、depth 為 0（慢、淺）到 2（快、深）。
export function Wave({ speed = 1, depth = 1, shape = 'box', size = 44 }: { speed?: number; depth?: number; shape?: Shape; size?: number }) {
  const cycles = [2, 3, 5][speed]
  const amp = [2.5, 4.5, 7][depth]
  const points: string[] = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    const envelope = { box: 1, rise: 1, fall: 1, shrink: 1 - 0.85 * t, grow: 0.15 + 0.85 * t, diamond: 1 - Math.abs(2 * t - 1) * 0.85, flat: 0 }[shape]
    const center = 10 + (shape === 'rise' ? 4 - 8 * t : shape === 'fall' ? -4 + 8 * t : 0)
    points.push(`${(2 + t * 40).toFixed(1)},${(center - Math.sin(t * cycles * 2 * Math.PI) * amp * envelope).toFixed(1)}`)
  }
  return (
    <svg className="wave" width={size} height={size * (20 / 44)} viewBox="0 0 44 20" aria-hidden="true">
      <polyline points={points.join(' ')} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

const DAM_SHAPES: Record<string, Shape> = {
  'D 上昇形': 'rise',
  'E 下降形': 'fall',
  'F 縮小形': 'shrink',
  'G 拡張形': 'grow',
  'H ひし形': 'diamond',
  'N ノンビブ形': 'flat',
}

// 已存的類型 → 圖示，用在分數紀錄的詳細項目。
export function VibratoIcon({ type, size = 32 }: { type: string; size?: number }) {
  const shape = DAM_SHAPES[type]
  if (shape) return <Wave shape={shape} size={size} />
  const dam = /^([ABC])-([123])/.exec(type)
  if (dam) return <Wave speed={DAM_BOX_SPEEDS.indexOf(dam[1] as 'A')} depth={3 - Number(dam[2])} size={size} />
  const [speed, depth] = type.split('・')
  const s = JOY_SPEEDS.indexOf(speed as '早い')
  const d = JOY_DEPTHS.indexOf(depth as '深い')
  return s >= 0 && d >= 0 ? <Wave speed={s} depth={2 - d} size={size} /> : null
}

// ---------- ビブラートタイプ ----------

// 九宮格：橫向速度（左慢右快）、縱向深度（上深下淺）。
export function VibratoPicker({ field, value, onChange }: { field: VibratoField; value: string; onChange: (v: string) => void }) {
  const pick = (v: string) => onChange(value === v ? '' : v)
  const dam = field.scheme === 'dam'
  const speeds = dam ? ['遅い', '標準', '速い'] : JOY_SPEEDS
  const depths = dam ? ['深い', '標準', '浅い'] : JOY_DEPTHS
  const cell = (s: number, d: number) =>
    dam ? damBoxType(DAM_BOX_SPEEDS[s], DAM_BOX_DEPTHS[d]) : joyType(JOY_SPEEDS[s], JOY_DEPTHS[d])

  return (
    <div className="vibrato-picker">
      <div className="vibrato-grid" role="group" aria-label={msg.vibratoAxes(field.label)}>
        <span aria-hidden="true" />
        {speeds.map((s) => (
          <span key={s} className="axis-col" aria-hidden="true">{s}</span>
        ))}
        {depths.map((depthLabel, d) => (
          <div key={depthLabel} className="vibrato-row">
            <span className="axis-row" aria-hidden="true">{depthLabel}</span>
            {speeds.map((_, s) => {
              const v = cell(s, d)
              return (
                <button key={v} type="button" className="vibrato-cell" aria-pressed={value === v} aria-label={v} onClick={() => pick(v)}>
                  <Wave speed={s} depth={2 - d} />
                  {dam && <span className="small">{v.split(' ')[0]}</span>}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      {dam && (
        <div className="vibrato-shapes" role="group" aria-label="ボックス形以外">
          {DAM_SHAPE_TYPES.map((v) => (
            <button key={v} type="button" className="vibrato-cell" aria-pressed={value === v} aria-label={v} onClick={() => pick(v)}>
              <Wave shape={DAM_SHAPES[v]} />
              <span className="small">{v}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------- 安定性、リズム ----------

export function LevelMeter({ field, value, onChange }: { field: LevelField; value: string; onChange: (v: string) => void }) {
  const n = field.labels.length
  const current = value ? Number(value) : 0
  const set = (level: number) => onChange(level ? String(level) : '')
  const centered = field.meter === 'centered'
  const mid = (n + 1) / 2
  // rising：越右越高；centered：中間最高、兩側遞減。
  const height = (level: number) =>
    centered ? 100 - (Math.abs(level - mid) / (mid - 1)) * 60 : 30 + ((level - 1) / (n - 1)) * 70
  const on = (level: number) => (centered ? level === current : level <= current)

  const bars = (
    <div className={`meter-bars ${field.meter}`} role="group" aria-label={field.label}>
      {field.labels.map((label, i) => {
        const level = i + 1
        return (
          <button
            key={level}
            type="button"
            className="meter-bar"
            aria-pressed={level === current}
            aria-label={label}
            onClick={() => set(level === current ? 0 : level)}
          >
            <span className={on(level) ? 'on' : undefined} style={{ height: `${height(level)}%` }} />
          </button>
        )
      })}
    </div>
  )
  const status = <span className="meter-value">{current ? field.labels[current - 1] : msg.notSelected}</span>

  if (centered)
    return (
      <div className="level-meter">
        {bars}
        <div className="meter-ends">
          <span>{field.ends?.[0]}</span>
          {status}
          <span>{field.ends?.[1]}</span>
        </div>
      </div>
    )

  return (
    <div className="level-meter">
      <div className="meter-stepper">
        <button type="button" className="icon-button" aria-label={msg.decrease(field.label)} disabled={current === 0} onClick={() => set(current - 1)}>
          <Icon name="minus" />
        </button>
        {bars}
        <button type="button" className="icon-button" aria-label={msg.increase(field.label)} disabled={current === n} onClick={() => set(current + 1)}>
          <Icon name="plus" />
        </button>
      </div>
      <div className="meter-ends">
        <span>低</span>
        {status}
        <span>高</span>
      </div>
    </div>
  )
}

// ---------- 上手さ：星星評分 ----------

const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z'

function Star({ fill, size }: { fill: number; size: number }) {
  return (
    <svg className="star" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR} className="star-empty" />
      {fill > 0 && <path d={STAR} className="star-full" style={{ clipPath: fill < 1 ? 'inset(0 50% 0 0)' : undefined }} />}
    </svg>
  )
}

export function StarsView({ value, max = 5, size = 16 }: { value: number; max?: number; size?: number }) {
  return (
    <span className="stars-view" aria-hidden="true">
      {Array.from({ length: max }, (_, i) => (
        <Star key={i} fill={Math.min(1, Math.max(0, value - i))} size={size} />
      ))}
    </span>
  )
}

// 每顆星左半是 .5、右半是整數；點目前的值一次清除。
export function StarRating({ label, max, value, onChange }: { label: string; max: number; value: string; onChange: (v: string) => void }) {
  const current = value ? Number(value) : 0
  const pick = (v: number) => onChange(v === current ? '' : String(v))
  return (
    <div className="star-rating">
      <div className="star-row" role="group" aria-label={label}>
        {Array.from({ length: max }, (_, i) => (
          <span key={i} className="star-slot">
            <Star fill={Math.min(1, Math.max(0, current - i))} size={30} />
            {[i + 0.5, i + 1].map((v) => (
              <button key={v} type="button" aria-label={`${label} ${v}`} aria-pressed={v === current} onClick={() => pick(v)} />
            ))}
          </span>
        ))}
      </div>
      <span className="meter-value">{current ? current.toFixed(1) : msg.notSelected}</span>
    </div>
  )
}

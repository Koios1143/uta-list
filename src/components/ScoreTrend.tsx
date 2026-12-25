import type { ScoreEntry } from '../types'
import { msg } from '../lib/i18n'

const W = 320
const H = 80
const PAD = 6

// entries 需依 sung_at 升冪排列（fetchSongDetail 已排序）。
export default function ScoreTrend({ entries }: { entries: ScoreEntry[] }) {
  const scores = entries.map((e) => e.score)
  const lo = Math.floor(Math.min(...scores))
  const hi = Math.ceil(Math.max(...scores))
  const span = Math.max(hi - lo, 1)
  const x = (i: number) => PAD + (i * (W - 2 * PAD)) / (entries.length - 1)
  const y = (v: number) => H - PAD - ((v - lo) * (H - 2 * PAD)) / span
  const points = entries.map((e, i) => `${x(i)},${y(e.score)}`).join(' ')

  return (
    <svg className="trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={msg.scoreTrend}>
      <text x={PAD} y={12} className="trend-label">{hi}</text>
      <text x={PAD} y={H - 2} className="trend-label">{lo}</text>
      <polyline points={points} fill="none" />
      {entries.map((e, i) => (
        <circle key={e.id} cx={x(i)} cy={y(e.score)} r={3}>
          <title>{`${e.sung_at}  ${e.score.toFixed(3)}`}</title>
        </circle>
      ))}
    </svg>
  )
}

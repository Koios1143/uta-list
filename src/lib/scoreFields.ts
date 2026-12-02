// 各採點方案的詳細項目。總合得点沿用 score_entries.score，其餘項目存在 score_entries.details（jsonb）。
// 新增或調整項目只改這個檔案；key 一旦有資料就不要改名。

export type ScoreField =
  | { key: string; label: string; kind: 'number'; min: number; max: number; step: number; unit?: string }
  | { key: string; label: string; kind: 'count' }
  // 分級：存 1…n 的數字，labels[i] 是第 i+1 級的說明。
  // meter：rising 是越右越高的長條（安定性）；centered 是中間最高、兩側較低（リズム），ends 是兩端的說明。
  | { key: string; label: string; kind: 'level'; labels: string[]; meter: 'rising' | 'centered'; ends?: [string, string] }
  // ビブラートタイプ：以速度 × 深度的九宮格選擇；DAM 另有 6 種波形。
  | { key: string; label: string; kind: 'vibrato'; scheme: 'dam' | 'joy'; options: string[] }
  // 精密採点Ai Heart 的ハートタイプ：選項用彩色愛心顯示。
  | { key: string; label: string; kind: 'heart'; options: string[] }
  | { key: string; label: string; kind: 'text' }

export interface ScoreGroup {
  title?: string
  fields: ScoreField[]
}

export type ScoreDetails = Record<string, number | string>

const num = (key: string, label: string, max: number, step: number, unit?: string): ScoreField => ({
  key,
  label,
  kind: 'number',
  min: 0,
  max,
  step,
  unit,
})
const count = (key: string, label: string): ScoreField => ({ key, label, kind: 'count' })
const comment: ScoreField = { key: 'comment', label: '評価コメント', kind: 'text' }

// DAM ビブラート類型：https://www.clubdam.com/membership/import/marking/vibrato_description.html
// ボックス形的字母是速度（A 最快、C 最慢），數字是深度（3 最深）。
export const DAM_BOX_SPEEDS = ['C', 'B', 'A'] as const
export const DAM_BOX_DEPTHS = [3, 2, 1] as const
export const damBoxType = (speed: string, depth: number) => `${speed}-${depth} ボックス形`
export const DAM_SHAPE_TYPES = ['D 上昇形', 'E 下降形', 'F 縮小形', 'G 拡張形', 'H ひし形', 'N ノンビブ形'] as const
const DAM_VIBRATO_TYPES = [
  ...['A', 'B', 'C'].flatMap((g) => [1, 2, 3].map((n) => damBoxType(g, n))),
  ...DAM_SHAPE_TYPES,
]

const DAM_BASE: ScoreGroup[] = [
  {
    fields: [
      num('pitch', '音程', 100, 1, '%'),
      { key: 'stability', label: '安定性', kind: 'level', meter: 'rising', labels: Array.from({ length: 10 }, (_, i) => `${i + 1}`) },
      num('expression', '表現力', 100, 1),
      {
        key: 'rhythm',
        label: 'リズム',
        kind: 'level',
        meter: 'centered',
        ends: ['タメ', '走り'],
        labels: ['タメ 3', 'タメ 2', 'タメ 1', 'ジャスト', '走り 1', '走り 2', '走り 3'],
      },
      num('dynamics', '抑揚', 100, 0.1),
    ],
  },
  {
    title: 'ビブラート',
    fields: [
      count('vibrato_count', '次數'),
      num('vibrato_sec', '合計秒數', 600, 0.1, '秒'),
      { key: 'vibrato_type', label: 'タイプ', kind: 'vibrato', scheme: 'dam', options: DAM_VIBRATO_TYPES },
      num('vibrato_skill', '上手さ', 5, 0.5),
    ],
  },
  { title: 'ロングトーン', fields: [num('longtone_skill', '上手さ', 5, 0.5)] },
  { title: '技法', fields: [count('shakuri', 'しゃくり'), count('kobushi', 'こぶし'), count('fall', 'フォール')] },
]

const DAM_AI: ScoreGroup[] = [...DAM_BASE, { title: 'ボーナス', fields: [num('ai_bonus', 'Ai 感性ボーナス', 100, 0.001)] }]

// 5 種單一類型，加上兩兩組合的 10 種，共 15 種。
const HEART_BASE = ['パワフル', 'ヒーリング', 'スマイル', 'テクニカル', 'バランス']
const HEART_TYPES = [...HEART_BASE, ...HEART_BASE.flatMap((a, i) => HEART_BASE.slice(i + 1).map((b) => `${a} ＆ ${b}`))]

const DAM_AI_HEART: ScoreGroup[] = [
  ...DAM_BASE.map((g) =>
    g.title === '技法' ? { ...g, fields: [...g.fields, count('accent', 'アクセント'), count('hammering', 'ハンマリング')] } : g,
  ),
  {
    title: 'ハート',
    fields: [
      { key: 'heart_type', label: 'ハートタイプ', kind: 'heart', options: HEART_TYPES },
      num('hearing', '聴感', 100, 0.1),
      num('heart_bonus', 'ハートボーナス', 100, 0.001),
    ],
  },
]

export const JOY_SPEEDS = ['遅い', '標準', '早い'] as const
export const JOY_DEPTHS = ['深い', '標準', '浅い'] as const
export const joyType = (speed: string, depth: string) => `${speed}・${depth}`
const JOY_VIBRATO_TYPES = JOY_SPEEDS.flatMap((speed) => JOY_DEPTHS.map((depth) => joyType(speed, depth)))

const JOY_MASTER: ScoreGroup[] = [
  {
    fields: [
      num('pitch', '音程', 40, 0.001, '/ 40'),
      num('stability', '安定感', 30, 0.001, '/ 30'),
      num('dynamics', '抑揚', 15, 0.001, '/ 15'),
      num('longtone', 'ロングトーン', 10, 0.001, '/ 10'),
      num('technique', 'テクニック', 5, 0.001, '/ 5'),
      {
        key: 'rhythm',
        label: 'リズム',
        kind: 'level',
        meter: 'centered',
        ends: ['後ろノリ', '前ノリ'],
        labels: ['1 後ろノリ', '2 後ろノリ', '3 後ろノリ', '4 ジャスト', '5 前ノリ', '6 前ノリ', '7 前ノリ'],
      },
    ],
  },
  {
    title: '技法',
    fields: [
      count('kobushi', 'こぶし'),
      count('shakuri', 'しゃくり'),
      count('vibrato_count', 'ビブラート'),
      { key: 'vibrato_type', label: 'ビブラートタイプ', kind: 'vibrato', scheme: 'joy', options: JOY_VIBRATO_TYPES },
    ],
  },
]

const JOY_AI: ScoreGroup[] = [...JOY_MASTER, { title: 'ボーナス', fields: [num('ai_bonus', 'AI ボーナス', 100, 0.001)] }]

const BY_SYSTEM: Record<string, ScoreGroup[]> = {
  '精密採点Ai Heart': DAM_AI_HEART,
  '精密採点Ai': DAM_AI,
  '精密採点コラボ': DAM_BASE,
  '精密採点DXミリオン': DAM_BASE,
  '精密採点DX-G': DAM_BASE,
  '精密採点DXデュエット': DAM_BASE,
  '分析採点AI＋': JOY_AI,
  'スマホで分析採点AI＋': JOY_AI,
  '分析採点AI': JOY_AI,
  'スマホで分析採点AI': JOY_AI,
  '分析採点マスター': JOY_MASTER,
  'スマホで分析採点': JOY_MASTER,
}

// 評価コメント放在每個方案的最後。
export function scoreGroups(systemName: string): ScoreGroup[] {
  return [...(BY_SYSTEM[systemName] ?? []), { fields: [comment] }]
}

export function formatField(field: ScoreField, value: number | string): string {
  switch (field.kind) {
    case 'level':
      return field.labels[Number(value) - 1] ?? String(value)
    case 'number':
      return field.unit === '%' ? `${value}%` : field.unit === '秒' ? `${value} 秒` : String(value)
    case 'count':
      return `${value} 次`
    default:
      return String(value)
  }
}

// 表單的字串輸入 → 要存的 details。空白略過；超出範圍回傳錯誤訊息。
export function parseDetails(groups: ScoreGroup[], input: Record<string, string>): { details: ScoreDetails } | { error: string } {
  const details: ScoreDetails = {}
  for (const field of groups.flatMap((g) => g.fields)) {
    const raw = input[field.key]?.trim()
    if (!raw) continue
    if (field.kind === 'heart' || field.kind === 'vibrato' || field.kind === 'text') {
      details[field.key] = raw
      continue
    }
    const value = Number(raw)
    const [min, max] =
      field.kind === 'number' ? [field.min, field.max] : field.kind === 'level' ? [1, field.labels.length] : [0, 9999]
    const whole = field.kind !== 'number'
    if (!Number.isFinite(value) || value < min || value > max || (whole && !Number.isInteger(value)))
      return { error: `${field.label} 需在 ${min} 到 ${max} 之間${whole ? '的整數' : ''}` }
    details[field.key] = value
  }
  return { details }
}

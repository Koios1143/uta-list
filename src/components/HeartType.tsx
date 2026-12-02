// 精密採点Ai Heart 的ハートタイプ：顏色依官網（パワフル紅、ヒーリング綠、スマイル黃、テクニカル紫、バランス粉紅），
// 兩兩組合時愛心左右各半。
const COLOR: Record<string, string> = {
  パワフル: '#e53935',
  ヒーリング: '#2e9d4f',
  スマイル: '#f6c026',
  テクニカル: '#8e3fc4',
  バランス: '#f06aa8',
}

const HEART = 'M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21z'

const parts = (type: string) => type.split('＆').map((s) => s.trim())

export function HeartIcon({ type, size = 24 }: { type: string; size?: number }) {
  const [left, right = left] = parts(type)
  const id = `heart-${[...type].map((c) => c.charCodeAt(0).toString(36)).join('')}`
  return (
    <svg className="heart-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d={HEART} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect x="0" y="0" width="12" height="24" fill={COLOR[left] ?? 'currentColor'} />
        <rect x="12" y="0" width="12" height="24" fill={COLOR[right] ?? 'currentColor'} />
      </g>
      <path d={HEART} fill="none" stroke="rgb(0 0 0 / 0.15)" strokeWidth="0.75" />
    </svg>
  )
}

export function HeartTypePicker({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="heart-picker" role="group" aria-label="ハートタイプ">
      {options.map((type) => (
        <button
          key={type}
          type="button"
          className="heart-option"
          aria-pressed={value === type}
          aria-label={type}
          onClick={() => onChange(value === type ? '' : type)}
        >
          <HeartIcon type={type} size={28} />
          <span>
            {parts(type).map((p, i) => (
              <span key={i}>{p}</span>
            ))}
          </span>
        </button>
      ))}
    </div>
  )
}

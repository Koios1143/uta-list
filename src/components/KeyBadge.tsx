import { formatKey } from '../types'
import { msg } from '../lib/i18n'

export default function KeyBadge({ shift, large = false }: { shift: number; large?: boolean }) {
  return (
    <span className={`key-badge${large ? ' large' : ''}${shift === 0 ? ' zero' : ''}`} aria-label={msg.key(formatKey(shift))}>
      <span className="key-label" aria-hidden="true">KEY</span>
      <span className="key-value" aria-hidden="true">{formatKey(shift)}</span>
    </span>
  )
}

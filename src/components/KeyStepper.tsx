import { KEY_RANGE, formatKey } from '../types'
import Icon from './Icon'

export default function KeyStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label="Key 調整">
      <button type="button" aria-label="降 Key" disabled={value <= -KEY_RANGE} onClick={() => onChange(value - 1)}>
        <Icon name="minus" />
      </button>
      <button type="button" className="stepper-value" title="點一下回到原調" onClick={() => onChange(0)}>
        {formatKey(value)}
      </button>
      <button type="button" aria-label="升 Key" disabled={value >= KEY_RANGE} onClick={() => onChange(value + 1)}>
        <Icon name="plus" />
      </button>
    </div>
  )
}

import { KEY_RANGE, formatKey } from '../types'
import { msg } from '../lib/i18n'
import Icon from './Icon'

export default function KeyStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label={msg.keyAdjust}>
      <button type="button" aria-label={msg.keyDown} disabled={value <= -KEY_RANGE} onClick={() => onChange(value - 1)}>
        <Icon name="minus" />
      </button>
      <button type="button" className="stepper-value" title={msg.keyReset} onClick={() => onChange(0)}>
        {formatKey(value)}
      </button>
      <button type="button" aria-label={msg.keyUp} disabled={value >= KEY_RANGE} onClick={() => onChange(value + 1)}>
        <Icon name="plus" />
      </button>
    </div>
  )
}

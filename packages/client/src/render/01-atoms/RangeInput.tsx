/**
 * The RangeInput atom: the native range strip a slider field draws beside
 * its number entry. The accent colour, the light-dark scheme, and the min
 * and step defaults live here; the range cap (the hardware-priced sliderMax
 * or the static max) is resolved by the field and handed in as `max`.
 * @module dsh-plugin-local-infer/client/render/01-atoms/RangeInput
 */

import type { CSSProperties, ReactNode } from 'react'
import { TOKEN_ACCENT } from '../00-global/tokens.ts'
import { react } from '../react.ts'

// The strip stretches the row's remaining width. The accent token paints
// the filled track and thumb, and colorScheme lets the native control pick
// its parts for the device theme (the same contract INPUT_STYLE strikes for
// the text fields).
const RANGE_INPUT_STYLE: CSSProperties = {
  flex: 1,
  accentColor: TOKEN_ACCENT,
  colorScheme: 'light dark',
}

export interface RangeInputProps {
  // The current value. An absent value parks the strip at the floor (the
  // field's min, else 0): an unpriced field shows its range's low end, the
  // way the card priced the strip inline.
  value?: number | undefined
  // The range floor, defaulted to 0.
  min?: number | undefined
  // The range cap, resolved by the owner (sliderMax, else max, else 100).
  max: number
  // The drag granularity, defaulted to 1.
  step?: number | undefined
  disabled?: boolean
  onChange: (value: number) => void
}

/** RangeInput renders one slider strip and commits the dragged number. */
export function RangeInput(props: RangeInputProps): ReactNode {
  const { value, min, max, step, disabled, onChange } = props
  const floor = min ?? 0
  return (
    <input
      type="range"
      style={RANGE_INPUT_STYLE}
      disabled={disabled}
      min={floor}
      max={max}
      step={step ?? 1}
      value={value ?? floor}
      onChange={(event: { target: { value: string } }) => onChange(Number(event.target.value))}
    />
  )
}

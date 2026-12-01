/**
 * The Checkbox atom: the guarded DSH Checkbox renderer, drawing the seed
 * Checkbox (a native input with its visible label) when the host provides the
 * primitives and the card's inline label it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the native label-and-input
 * renders on a host whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Checkbox
 */

import type { ReactNode } from 'react'
import { getPrimitivesModule } from '../primitives-seam.ts'
import { react } from '../react.ts'

export interface CheckboxProps {
  checked: boolean
  disabled?: boolean
  label: string
  onChange: (checked: boolean) => void
}

// The DSH Checkbox atom (a native input with its visible label) with the
// card's inline label as the fallback.
export function renderCheckbox(checkboxProps: CheckboxProps): ReactNode {
  const primitives = getPrimitivesModule()
  if (primitives && typeof primitives.Checkbox === 'function') {
    return react.createElement(primitives.Checkbox, checkboxProps) as ReactNode
  }
  return (
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 12,
        cursor: 'pointer',
      }}
    >
      <input
        type="checkbox"
        checked={checkboxProps.checked}
        disabled={checkboxProps.disabled}
        onChange={(event) => checkboxProps.onChange(event.target.checked)}
      />
      {checkboxProps.label}
    </label>
  )
}

/**
 * The Checkbox atom: the guarded DSH Checkbox renderer, drawing the seed
 * Checkbox (a native input with its visible label) when the host provides
 * the primitives and the card's inline label it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the native label-and-input
 * renders on a host whose platform table predates the seed.
 *
 * The atom serves two reads, and the rendered difference sits with `label`:
 * a labelled checkbox (Auto Rebuild, the agent-default box, the allow-run
 * gate) takes the seed Checkbox when present; an unlabelled checkbox (the
 * field-level checkbox of a form row) always draws the bare accent-coloured
 * native box, because the seed Checkbox always paints a visible label and
 * the form row's own label element already names the field.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Checkbox
 */

import type { CSSProperties, ReactNode } from 'react'
import { DISABLED_OPACITY, TOKEN_ACCENT } from '../00-global/tokens.ts'
import { getPrimitivesComponent } from '../primitives-seam.ts'
import { react } from '../react.ts'

export interface CheckboxProps {
  checked: boolean
  disabled?: boolean | undefined
  // The visible label. Given, the checkbox reads as a labelled control (the
  // seed Checkbox when present, the label-nested fallback otherwise).
  // Omitted, it reads as the field-level bare box described above.
  label?: string | undefined
  onChange: (checked: boolean) => void
}

// The DSH Checkbox atom (a native input with its visible label) with the
// card's inline label as the fallback; without a label, the field-level
// native box the 32px input style would stretch.
export function renderCheckbox(checkboxProps: CheckboxProps): ReactNode {
  const seed = getPrimitivesComponent('Checkbox')
  if (checkboxProps.label !== undefined && seed !== null) {
    return react.createElement(seed, checkboxProps) as ReactNode
  }
  // The native box both fallbacks draw. Given a style it is the field-level
  // accent box; without one it is the unstyled input inside the labelled
  // fallback, where the label element paints.
  const nativeBox = (style?: CSSProperties) => (
    <input
      type="checkbox"
      checked={checkboxProps.checked}
      disabled={checkboxProps.disabled}
      {...(style !== undefined ? { style } : {})}
      onChange={(event: { target: { checked: boolean } }) =>
        checkboxProps.onChange(event.target.checked)
      }
    />
  )
  if (checkboxProps.label === undefined) {
    return nativeBox({
      accentColor: TOKEN_ACCENT,
      colorScheme: 'light dark',
      opacity: checkboxProps.disabled ? DISABLED_OPACITY : 1,
    })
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
      {nativeBox()}
      {checkboxProps.label}
    </label>
  )
}

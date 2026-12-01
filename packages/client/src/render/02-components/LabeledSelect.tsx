/**
 * LabeledSelect is the label-plus-select-plus-help form row the Engine,
 * Model, and Build mode rows repeat: the LABEL_STYLE label, the Select
 * atom's pill, and the HelpRow that shows while the help toggle is on. The
 * row shape has one home here; the caller prices the items, the selected
 * pill label (each row has its own fallback copy), and the onSelect driver,
 * so the card keeps owning the store binding.
 * @module dsh-plugin-local-infer/client/render/02-components/LabeledSelect
 */

import type { ReactNode } from 'react'
import { LABEL_STYLE, ROW_STYLE } from '../00-global/tokens.ts'
import { HelpRow } from '../01-atoms/HelpRow.tsx'
import { renderSelect } from '../01-atoms/Select.tsx'
import type { SelectItem } from '../01-atoms/SelectPill.tsx'
import { react } from '../react.ts'

export interface LabeledSelectProps {
  // The row label drawn in the 120px LABEL_STYLE column.
  label: string
  // The pill's selected-item label, resolved by the caller.
  selectedLabel: string
  // The dropdown rows the Select atom draws.
  items: SelectItem[]
  // The selected id.
  value: string
  // The select driver: it receives the chosen id (an empty id clears the
  // value, the native fallback's '' option behavior).
  onSelect: (id: string) => void
  // The help toggle: the description row shows only while it is on.
  help: boolean
  // The description row's text.
  helpText: string
}

/** LabeledSelect renders one label-plus-select-plus-help form row. */
export function LabeledSelect(props: LabeledSelectProps): ReactNode {
  const { label, selectedLabel, items, value, onSelect, help, helpText } = props
  return (
    <>
      <div style={ROW_STYLE}>
        <label style={LABEL_STYLE}>{label}</label>
        {renderSelect({ value, label: selectedLabel, items, onSelect })}
      </div>
      {help ? <HelpRow text={helpText} /> : null}
    </>
  )
}

/**
 * Field is one form-model field: the control its control kind names
 * (checkbox, dropdown, slider plus number, the chat-template combo, or a
 * free-text input), the field label, the disabled reason, the help row, and
 * the inline warnings anchored to the field. The combo field (the chat
 * template) renders its own labeled rows, so it skips the outer label.
 *
 * It was the card's renderField function; it renders as a JSX element,
 * never a function call: a call would run NumberField's and
 * ChatTemplateField's hooks in the caller's hook context, and the caller's
 * hook count would vary with the field list (a re-price that changes the
 * form model then throws the hook-order invariants 308/310).
 * @module dsh-plugin-local-infer/client/render/02-components/Field
 */

import type { CSSProperties, ReactNode } from 'react'
import type { FormFieldModel, WarningModel } from 'dsh-plugin-local-infer/ui'
import { LABEL_STYLE, ROW_STYLE } from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import { renderCheckbox } from '../01-atoms/Checkbox.tsx'
import { HelpRow } from '../01-atoms/HelpRow.tsx'
import { InlineWarning } from '../01-atoms/InlineWarning.tsx'
import { NumberField } from '../01-atoms/NumberField.tsx'
import { RangeInput } from '../01-atoms/RangeInput.tsx'
import { renderSelect } from '../01-atoms/Select.tsx'
import { TextInput } from '../01-atoms/TextInput.tsx'
import { react } from '../react.ts'
import { ChatTemplateField } from './ChatTemplateField.tsx'

/** The field-edit callback the form fields run: one config key to a value. */
export type OnValue = (key: string, value: unknown) => void

export interface FieldProps {
  field: FormFieldModel
  onValue: OnValue
  inlineWarnings: WarningModel[]
  help: boolean
  t: TextTable
}

// The disabled-reason span: quiet tertiary text after the control. It
// hand-writes the --dsw-alias-label-tertiary token (the spelling
// renderField carried); TASK-022 owns the token-spelling reconciliation,
// and the value renders as it always has.
const DISABLED_REASON_STYLE: CSSProperties = {
  fontSize: 11,
  color: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
}

// The slider unit label. It hand-writes the --dsw-alias-label-secondary
// token (the spelling renderField carried); TASK-022 owns the
// token-spelling reconciliation, and the value renders as it always has.
const UNIT_LABEL_STYLE: CSSProperties = {
  width: 48,
  flex: 'none',
  fontSize: 11,
  color: 'var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))',
}

// The number entry beside (or instead of) the range strip: one flex row the
// strip, the entry, and the unit label share.
const SLIDER_ROW_STYLE: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flex: 1 }

/**
 * Field draws one form-model field row plus its help row and anchored
 * warnings.
 */
export function Field(props: FieldProps): ReactNode {
  const { field, onValue, inlineWarnings, help, t } = props
  const value = field.value
  const control = field.control
  let input: ReactNode
  let comboField = false
  if (control.kind === 'checkbox') {
    // The field checkbox is the Checkbox atom's unlabelled path: the bare
    // native control keeps the browser's box size (the 32px input style
    // would stretch it), and the row's label element already names it (the
    // atom's doc comment records the difference from the labelled boxes).
    input = renderCheckbox({
      checked: value === true,
      disabled: field.disabled,
      onChange: (checked: boolean) => onValue(field.key, checked),
    })
  } else if (control.kind === 'dropdown') {
    // The enum options plus the '' row the native select cleared with: the
    // pill's first menu row, the one an empty value selects.
    const dropdownItems = [
      { id: '', label: '—' },
      ...control.options.map((option) => ({
        id: String(option.value),
        label: option.note !== undefined ? option.label + ' · ' + option.note : option.label,
      })),
    ]
    const dropdownValue = value === undefined || value === null ? '' : String(value)
    const dropdownLabel =
      dropdownItems.find((item) => item.id === dropdownValue)?.label ?? '—'
    input = renderSelect({
      value: dropdownValue,
      label: dropdownLabel,
      items: dropdownItems,
      onSelect: (id) => onValue(field.key, id === '' ? undefined : id),
      disabled: field.disabled,
    })
  } else if (control.kind === 'slider') {
    // The readout is a number input, not a label: type a value or use the
    // spin buttons, and the slider and the estimate follow. The unit moves to
    // a small label beside the input, because a native number input cannot
    // carry suffix text. The range strip's cap is the hardware-priced
    // sliderMax when the form declares one, else the static max, else 100.
    const numeric = typeof value === 'number' ? value : undefined
    const sliderCap =
      control.sliderMax !== undefined
        ? control.sliderMax
        : control.max !== undefined
          ? control.max
          : 100
    const unitLabel = control.unit ? <span style={UNIT_LABEL_STYLE}>{control.unit}</span> : null
    const numberControl: { min?: number; max?: number; step?: number } = {}
    if (control.min !== undefined) {
      numberControl.min = control.min
    }
    if (control.max !== undefined) {
      numberControl.max = control.max
    }
    if (control.step !== undefined) {
      numberControl.step = control.step
    }
    // A JSX element, not a function call: a call would run NumberField's
    // hooks in the enclosing tree's hook context, and the hook count would
    // vary with the field list (a re-price that changes the form model then
    // throws the hook-order invariants 308/310).
    const numberEntry: ReactNode = (
      <NumberField
        field={{ key: field.key, value: numeric, disabled: field.disabled }}
        control={numberControl}
        onValue={onValue}
      />
    )
    if (control.slider === false) {
      // A plain number entry: no range strip (the port field's case).
      input = (
        <span style={SLIDER_ROW_STYLE}>
          {numberEntry}
          {unitLabel}
        </span>
      )
    } else {
      input = (
        <span style={SLIDER_ROW_STYLE}>
          <RangeInput
            min={control.min}
            max={sliderCap}
            step={control.step}
            value={numeric}
            disabled={field.disabled}
            onChange={(next) => onValue(field.key, next)}
          />
          {numberEntry}
          {unitLabel}
        </span>
      )
    }
  } else if (control.kind === 'combo') {
    // The chat template: a preset dropdown (shipped presets plus a Custom
    // entry) and a "Custom Chat template" text field that shows while the
    // preset is Custom. The ChatTemplateField owns both rows and the single
    // effective value, so the finicky free-text combo is gone.
    comboField = true
    input = (
      <ChatTemplateField
        field={{
          key: field.key,
          value: value === undefined || value === null ? '' : String(value),
          disabled: field.disabled,
        }}
        control={{
          options: control.options.map((option) => ({
            value: String(option.value),
            label: option.label,
            ...(option.note !== undefined ? { note: option.note } : {}),
          })),
        }}
        onValue={onValue}
        t={t}
      />
    )
  } else {
    // text and picker both render the TextInput atom: the browser has no
    // native directory picker, so the path is typed.
    const placeholder = control.kind === 'text' ? control.placeholder : undefined
    input = (
      <TextInput
        value={value === undefined || value === null ? '' : String(value)}
        placeholder={placeholder}
        disabled={field.disabled}
        onChange={(next) => onValue(field.key, next)}
      />
    )
  }
  // A combo field renders its own labeled rows, so it skips the outer field
  // label and the disabled-reason span (the text field greys itself out while
  // disabled).
  const body = comboField ? (
    input
  ) : (
    <div style={ROW_STYLE}>
      <label style={LABEL_STYLE}>{field.label}</label>
      {input}
      {field.disabled && field.disabledReason ? (
        <span style={DISABLED_REASON_STYLE}>{field.disabledReason}</span>
      ) : null}
    </div>
  )
  return (
    <div style={{ marginTop: 6 }}>
      {body}
      {help ? <HelpRow text={field.description} /> : null}
      {inlineWarnings.map((warning) => (
        <InlineWarning key={warning.id} warning={warning} />
      ))}
    </div>
  )
}

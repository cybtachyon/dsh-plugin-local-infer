/**
 * The chat-template control: the preset dropdown (the shipped presets plus
 * a "Custom" entry) and the "Custom Chat template" text field that shows
 * while the preset is Custom. The single config value (the effective
 * --chat-template) is derived: a known preset value selects that preset, a
 * non-preset value selects Custom, and an empty value selects the blank
 * row. The local custom-mode flag keeps the text field open after a Custom
 * selection even while the value is still empty, so a fresh selection is
 * ready to type.
 *
 * The family split three ways (TASK-012): the absent-template hint is
 * ./ChatTemplateStatusRow.tsx and the auto-download effect is
 * ./useChatTemplateAutoDownload.ts. Everything is defined at module level,
 * not inside a render function, so React keeps one hook state per field
 * instead of remounting on every render.
 * @module dsh-plugin-local-infer/client/render/02-components/ChatTemplateField
 */

import type { CSSProperties, ReactNode } from 'react'
import { DISABLED_OPACITY, INPUT_STYLE, LABEL_STYLE, ROW_STYLE } from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import { renderSelect } from '../01-atoms/Select.tsx'
import { react } from '../react.ts'

// The field's column: the preset row and the custom row stacked, shrinking
// with the card (flex 1, minWidth 0).
const FIELD_COLUMN_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  flex: 1,
  minWidth: 0,
}

// The field the ChatTemplateField edits: its key, its current draft value
// (the config value is unknown-typed, and the template value is a string
// the user typed or a preset picked), and the disabled flag the card's
// dirty gate sets.
export interface ChatTemplateFieldField {
  key: string
  value: string | null | undefined
  disabled?: boolean
}

// One preset row the combo control offers: the value the config stores, its
// display label, and the optional note (a model name, a size) the label
// carries after a middle dot.
export interface ChatTemplateOption {
  value: string
  label: string
  note?: string
}

// The combo control the field renders: the preset rows, absent for an
// engine with no shipped presets (the dropdown then offers only the blank
// row and Custom).
export interface ChatTemplateFieldControl {
  options?: readonly ChatTemplateOption[]
}

export interface ChatTemplateFieldProps {
  field: ChatTemplateFieldField
  control: ChatTemplateFieldControl
  onValue: (key: string, value: string | undefined) => void
  t: TextTable
}

/**
 * ChatTemplateField renders the preset select and the custom text row. The
 * preset select draws through the Select atom (the DSH Menu pill, or the
 * native select a host without the seed keeps); the custom row is a plain
 * text input the user types a local path or an HF repo reference into.
 */
export function ChatTemplateField(props: ChatTemplateFieldProps): ReactNode {
  const { field, control, onValue, t } = props
  const value = field.value
  const options = control.options ?? []
  const isPreset = options.some((option) => String(option.value) === String(value))
  const valueIsEmpty = value === undefined || value === null || value === ''
  // The custom-mode flag starts from the value: a non-preset, non-empty
  // value is a custom template, so the text field opens ready.
  const [customMode, setCustomMode] = react.useState(!valueIsEmpty && !isPreset)

  const presetItems = [
    { id: '', label: t.modelAuto },
    ...options.map((option) => ({
      id: String(option.value),
      label: option.note ? option.label + ' · ' + option.note : option.label,
    })),
    { id: 'custom', label: t.custom },
  ]
  const presetValue = isPreset && !valueIsEmpty ? String(value) : customMode ? 'custom' : ''
  const presetLabel = presetItems.find((item) => item.id === presetValue)?.label ?? t.modelAuto

  const customValue = valueIsEmpty ? '' : String(value)

  // The label association: each row's label carries its control's element id
  // through htmlFor, so a screen reader names the control from the label.
  // The ids are stable per field key, so a re-render keeps the association.
  const selectId = 'dsh-li-' + field.key
  const customId = 'dsh-li-' + field.key + '-custom'

  const presetSelect = renderSelect({
    value: presetValue,
    label: presetLabel,
    items: presetItems,
    id: selectId,
    onSelect: (id) => {
      if (id === 'custom') {
        // Switch to custom mode: keep the current custom value if it is
        // one, else start empty. The text field opens ready to type.
        setCustomMode(true)
        if (valueIsEmpty || isPreset) {
          onValue(field.key, '')
        }
      } else if (id === '') {
        setCustomMode(false)
        onValue(field.key, undefined)
      } else {
        setCustomMode(false)
        onValue(field.key, id)
      }
    },
    ...(field.disabled ? { disabled: true } : {}),
  })

  return (
    <div style={FIELD_COLUMN_STYLE}>
      <div style={ROW_STYLE}>
        <label style={LABEL_STYLE} htmlFor={selectId}>
          {t.chatTemplatePreset}
        </label>
        {presetSelect}
      </div>
      {customMode ? (
        <div style={ROW_STYLE}>
          <label style={LABEL_STYLE} htmlFor={customId}>
            {t.customChatTemplate}
          </label>
          <input
            style={{ ...INPUT_STYLE, ...(field.disabled ? { opacity: DISABLED_OPACITY } : {}) }}
            id={customId}
            type="text"
            value={customValue}
            placeholder="local path or HF repo reference"
            disabled={field.disabled}
            onChange={(event: { target: { value: string } }) => onValue(field.key, event.target.value)}
          />
        </div>
      ) : null}
    </div>
  )
}

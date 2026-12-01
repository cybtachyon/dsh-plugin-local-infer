/**
 * The TextInput atom: the free-text input a text or picker field draws. The
 * field-token INPUT_STYLE plus the disabled opacity live here. The browser
 * has no native directory picker, so the picker path is typed too.
 * @module dsh-plugin-local-infer/client/render/01-atoms/TextInput
 */

import type { ReactNode } from 'react'
import { DISABLED_OPACITY, INPUT_STYLE } from '../00-global/tokens.ts'
import { react } from '../react.ts'

export interface TextInputProps {
  value: string
  // The element id a caller's label element associates with through
  // htmlFor (the chat-template custom row); absent renders no id.
  id?: string | undefined
  // The empty-field hint (a resolved default path, a placeholder copy); an
  // absent placeholder renders the empty attribute the card's inline input
  // carried.
  placeholder?: string | undefined
  disabled?: boolean | undefined
  onChange: (value: string) => void
}

/** TextInput renders one free-text input and commits every keystroke. */
export function TextInput(props: TextInputProps): ReactNode {
  const { value, id, placeholder, disabled, onChange } = props
  return (
    <input
      type="text"
      id={id}
      // The disabled opacity sits on top of INPUT_STYLE (the card's dirty
      // gate greys the field out without dropping its field tokens).
      style={{ ...INPUT_STYLE, ...(disabled ? { opacity: DISABLED_OPACITY } : {}) }}
      disabled={disabled}
      value={value}
      placeholder={placeholder ?? ''}
      onChange={(event: { target: { value: string } }) => onChange(event.target.value)}
    />
  )
}

/**
 * The primitive-renderer migration shim: every guarded renderer now lives in
 * its own atom under ./01-atoms/, and this module re-exports them for the
 * callers that have not moved to the atoms yet. TASK-018 deletes this file
 * once no file imports it, so a new import names the atom it uses.
 *
 * Two renderers still draw their own markup here: renderHelpRow (TASK-007
 * moves it into 01-atoms/HelpRow.tsx) and renderProcessButton (no atom task
 * has claimed it yet, so it keeps the seed-guard composition it always had
 * until one does).
 * @module dsh-plugin-local-infer/client/render/primitives
 */

import type { ReactNode } from 'react'
import { HELP_ROW_STYLE } from '../styles.ts'
import { GHOST_BUTTON } from './00-global/tokens.ts'
import { renderButton, type ButtonVariant } from './01-atoms/Button.tsx'
import { renderThrobber } from './01-atoms/Throbber.tsx'
import { react } from './react.ts'

export { renderButton, type ButtonVariant } from './01-atoms/Button.tsx'
export { renderCheckbox, type CheckboxProps } from './01-atoms/Checkbox.tsx'
export { renderStateDot, type StateDotState } from './01-atoms/StateDot.tsx'
export { renderThrobber } from './01-atoms/Throbber.tsx'
export { renderProgressStrip } from './01-atoms/ProgressStrip.tsx'
export { renderTag } from './01-atoms/Tag.tsx'
export { renderTextShimmer } from './01-atoms/TextShimmer.tsx'
export { renderPill } from './01-atoms/Pill.tsx'
export { renderSelect, type SelectOpts } from './01-atoms/Select.tsx'

// The per-field description line: it sits under the input column in the
// tertiary label the disabled reason reads, so a two-line description stays a
// quiet annotation. An empty text renders nothing.
export function renderHelpRow(text: string | null | undefined): ReactNode {
  if (text === null || text === undefined || text === '') {
    return null
  }
  return <div style={HELP_ROW_STYLE}>{text}</div>
}

// The reusable stateful process button: the Disable/Throbber/Reset lifecycle
// every process control (Get, Launch, Stop, Run, Download) shares. While the
// process is in flight (busy) it reads as a disabled control with the spinner
// and the in-progress label; when it settles the caller flips busy back to
// false and the control resets to the idle action button. A host without the
// seed keeps the native fallback through renderButton.
export interface ProcessButtonOpts {
  busy?: boolean
  label: string
  busyLabel: string
  variant?: ButtonVariant
  onClick?: () => void
  disabled?: boolean
}

export function renderProcessButton(opts: ProcessButtonOpts): ReactNode {
  if (opts.busy === true) {
    return (
      <button
        type="button"
        disabled
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, opacity: 0.7, ...GHOST_BUTTON }}
        aria-label={opts.busyLabel}
      >
        {renderThrobber()}
        <span>{opts.busyLabel}</span>
      </button>
    )
  }
  return renderButton(
    opts.variant,
    { onClick: opts.onClick, disabled: opts.disabled === true },
    opts.label,
  )
}

/**
 * Footer is the card's Save row: the right-aligned buttons under the card
 * body. Save labels itself Saving while the save cell is pending; Discard
 * rolls the draft back to the stored values and renders only when the card
 * hands the discard driver (the Orchestrator card's Save row has no stored
 * draft to roll back and renders Save alone). The card owns the drivers and
 * hands them as callbacks.
 * @module dsh-plugin-local-infer/client/render/02-components/Footer
 */

import type { CSSProperties, ReactNode } from 'react'
import type { TextTable } from '../../text.ts'
import { react } from '../react.ts'
import { renderButton } from '../01-atoms/Button.tsx'

// Footer alone reads this: the Orchestrator card used to import it to
// right-align a Save-only row and renders this component now (TASK-017).
const FOOTER_STYLE: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 8,
  marginTop: 4,
}

export interface FooterProps {
  // The store's save cell read: pending disables the button and relabels
  // it Saving.
  savePending: boolean
  // The save driver: the card's performSave call.
  onSave: () => void
  // The discard driver: the card's performDiscard call. Omitted by a Save
  // row with no discard (the Orchestrator card), which renders Save alone.
  onDiscard?: () => void
  t: TextTable
}

/** Footer renders the Save row, plus Discard when the card drives it. */
export function Footer(props: FooterProps): ReactNode {
  const { savePending, onSave, onDiscard, t } = props
  return (
    <div style={FOOTER_STYLE}>
      {onDiscard === undefined ? null : (
        renderButton(
          'ghost',
          {
            onClick: onDiscard,
          },
          t.discard,
        )
      )}
      {renderButton(
        'primary',
        {
          onClick: onSave,
          disabled: savePending,
        },
        savePending ? t.saving : t.save,
      )}
    </div>
  )
}

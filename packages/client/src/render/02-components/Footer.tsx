/**
 * Footer is the card's Save row: the Discard and Save buttons, right
 * aligned under the card body. Save labels itself Saving while the save cell
 * is pending; Discard rolls the draft back to the stored values. The card
 * owns both drivers and hands them as callbacks.
 * @module dsh-plugin-local-infer/client/render/02-components/Footer
 */

import type { CSSProperties, ReactNode } from 'react'
import type { TextTable } from '../../text.ts'
import { react } from '../react.ts'
import { renderButton } from '../01-atoms/Button.tsx'

export const FOOTER_STYLE: CSSProperties = {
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
  // The discard driver: the card's performDiscard call.
  onDiscard: () => void
  t: TextTable
}

/** Footer renders the Discard and Save row at the card's bottom. */
export function Footer(props: FooterProps): ReactNode {
  const { savePending, onSave, onDiscard, t } = props
  return (
    <div style={FOOTER_STYLE}>
      {renderButton(
        'ghost',
        {
          onClick: onDiscard,
        },
        t.discard,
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

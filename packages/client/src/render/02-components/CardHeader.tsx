/**
 * CardHeader is the card's title row: the section heading on the left, the
 * refresh and help-toggle circle buttons on the right. The refresh
 * re-fetches the read model, and the toggle flips the help state and
 * persists it; the card owns both drivers and hands them as callbacks.
 * @module dsh-plugin-local-infer/client/render/02-components/CardHeader
 */

import type { CSSProperties, ReactNode } from 'react'
import type { TextTable } from '../../text.ts'
import { react } from '../react.ts'
import { CircleButton } from '../01-atoms/CircleButton.tsx'

// The title row: heading left, controls right, an 8 px gap between them.
const HEADER_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
}

// The section heading.
const TITLE_STYLE: CSSProperties = { fontWeight: 600, fontSize: 14 }

// The button cluster: the refresh and help-toggle glyphs, 8 px apart.
const CONTROLS_STYLE: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 }

export interface CardHeaderProps {
  // The stored help toggle: the "?" button reads active (the accent fill)
  // from it.
  help: boolean
  // The refresh driver: the card's repriceAll call.
  onRefresh: () => void
  // The help toggle driver: the ui/patch dispatch plus performSave.
  onToggleHelp: () => void
  t: TextTable
}

/** CardHeader renders the title row with the refresh and help-toggle buttons. */
export function CardHeader(props: CardHeaderProps): ReactNode {
  const { help, onRefresh, onToggleHelp, t } = props
  return (
    <div style={HEADER_ROW_STYLE}>
      <div style={TITLE_STYLE}>{t.section}</div>
      <div style={CONTROLS_STYLE}>
        <CircleButton
          active={false}
          title={t.refresh}
          ariaLabel={t.refresh}
          onClick={onRefresh}
        >
          {'↻'}
        </CircleButton>
        <CircleButton
          active={help}
          pressed={help}
          title={t.helpToggle}
          ariaLabel={t.helpToggle}
          onClick={onToggleHelp}
        >
          {'?'}
        </CircleButton>
      </div>
    </div>
  )
}

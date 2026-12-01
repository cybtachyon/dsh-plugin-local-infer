/**
 * The CircleButton atom: the circular header button the card's title row
 * draws, the "?" help toggle and the refresh action. The active read is the
 * accent fill; the inactive read is the muted outline.
 * @module dsh-plugin-local-infer/client/render/01-atoms/CircleButton
 */

import type { CSSProperties, ReactNode } from 'react'
import { TOKEN_ACCENT, TOKEN_LABEL_SECONDARY, TOKEN_STROKE } from '../00-global/tokens.ts'
import { react } from '../react.ts'

// The circular header buttons: the "?" help toggle and the refresh
// action. The active state reads as the accent fill; the inactive state
// as the muted outline. The help preference persists through the save
// route, so it survives a reload.
export function HELP_BUTTON_STYLE(active: boolean): CSSProperties {
  return {
    width: 20,
    height: 20,
    flex: 'none',
    borderRadius: '50%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    fontSize: 12,
    lineHeight: 1,
    cursor: 'pointer',
    border: '1px solid ' + (active ? TOKEN_ACCENT : TOKEN_STROKE),
    background: active ? TOKEN_ACCENT : 'transparent',
    color: active ? '#fff' : TOKEN_LABEL_SECONDARY,
  }
}

export interface CircleButtonProps {
  // The accent-fill read: the help toggle passes its persisted flag, the
  // momentary refresh button draws inactive.
  active: boolean
  // The hover tooltip. It is also the accessible name the glyph alone cannot
  // carry: ariaLabel defaults to it, so a caller that names the button one
  // way says it once.
  title: string
  // The accessible name, for the rare button whose aria name differs from
  // the tooltip.
  ariaLabel?: string | undefined
  // The toggle read (aria-pressed). A momentary button (the refresh)
  // leaves it out.
  pressed?: boolean | undefined
  onClick: () => void
  children?: ReactNode
}

/** CircleButton renders one 20px round header button carrying its glyph. */
export function CircleButton(props: CircleButtonProps): ReactNode {
  const { active, title, ariaLabel, pressed, onClick } = props
  return (
    <button
      type="button"
      style={HELP_BUTTON_STYLE(active)}
      title={title}
      aria-label={ariaLabel ?? title}
      {...(pressed !== undefined ? { 'aria-pressed': pressed } : {})}
      onClick={onClick}
    >
      {props.children}
    </button>
  )
}

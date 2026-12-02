/**
 * The Pill atom: the guarded DSH Pill renderer, drawing the seed Pill (a
 * compact rounded label) when the host provides the primitives and the card's
 * native pill button otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native button renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Pill
 */

import type { CSSProperties, ReactNode } from 'react'
import { TOKEN_STROKE } from '../00-global/tokens.ts'
import { getPrimitivesComponent } from '../primitives-seam.ts'
import { react } from '../react.ts'

// The native Pill fallback's chrome: a compact rounded pill the Cancel
// affordance reads as on a host without the seed. It is a button, not a
// span, so the click the seed's Pill carries (the cancel handler) stays
// wired through the fallback.
const PILL_BUTTON_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  height: 20,
  padding: '0 8px',
  borderRadius: 10,
  whiteSpace: 'nowrap',
  font: 'inherit',
  fontSize: 11,
  lineHeight: 1,
  cursor: 'pointer',
  // TASK-022 folded the byte-identical TOKEN_STROKE spelling into the read.
  border: '1px solid ' + TOKEN_STROKE,
  background: 'transparent',
  color: 'inherit',
}

// The DSH Pill atom (a compact rounded label) with the card's native pill
// button as the fallback a host without the seed keeps. The seed's Pill
// takes the same label contract; the props (the click handler, the disabled
// state) pass through to it.
export function renderPill(label: string, pillProps: Record<string, unknown>): ReactNode {
  const seed = getPrimitivesComponent('Pill')
  if (seed !== null) {
    return react.createElement(seed, { ...pillProps }, label) as ReactNode
  }
  return react.createElement(
    'button',
    { type: 'button', style: PILL_BUTTON_STYLE, ...pillProps },
    label,
  ) as ReactNode
}

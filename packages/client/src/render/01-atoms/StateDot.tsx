/**
 * The StateDot atom: the guarded DSH StateDot renderer, drawing the seed
 * StateDot when the host provides the primitives and the card's colored glyph
 * it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the glyph span renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/StateDot
 */

import type { ReactNode } from 'react'
import { getPrimitivesModule } from '../primitives-seam.ts'
import { react } from '../react.ts'

// The state dot's semantic states (the DSH StateDot contract): green done,
// amber warning, red error, the spinner ongoing, neutral idle.
export type StateDotState = 'done' | 'warning' | 'error' | 'ongoing' | 'idle'

// The DSH StateDot semantics for the dep rows, with the card's colored glyphs
// as the fallback.
export function renderStateDot(state: StateDotState): ReactNode {
  const primitives = getPrimitivesModule()
  if (primitives && typeof primitives.StateDot === 'function') {
    return react.createElement(primitives.StateDot, { state }) as ReactNode
  }
  const glyph: Record<StateDotState, string> = {
    done: '✓',
    warning: '○',
    error: '✗',
    ongoing: '…',
    idle: '○',
  }
  const color: Record<StateDotState, string> = {
    done: '#34c38f',
    warning: 'var(--dsw-alias-label-warning, #ff9f0a)',
    error: 'var(--dsw-alias-label-error, #ff3b30)',
    ongoing: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
    idle: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
  }
  return (
    <span style={{ color: color[state] || 'inherit', width: 12, flex: 'none' }} aria-hidden="true">
      {glyph[state] || '○'}
    </span>
  )
}

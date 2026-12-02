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
import {
  TOKEN_LABEL_ERROR,
  TOKEN_LABEL_SUCCESS,
  TOKEN_LABEL_TERTIARY,
  TOKEN_LABEL_WARNING,
} from '../00-global/tokens.ts'
import { getPrimitivesComponent } from '../primitives-seam.ts'
import { react } from '../react.ts'

// The state dot's semantic states (the DSH StateDot contract): green done,
// amber warning, red error, the spinner ongoing, neutral idle.
export type StateDotState = 'done' | 'warning' | 'error' | 'ongoing' | 'idle'

// The DSH StateDot semantics for the dep rows, with the card's colored glyphs
// as the fallback.
export function renderStateDot(state: StateDotState): ReactNode {
  const seed = getPrimitivesComponent('StateDot')
  if (seed !== null) {
    return react.createElement(seed, { state }) as ReactNode
  }
  const glyph: Record<StateDotState, string> = {
    done: '✓',
    warning: '○',
    error: '✗',
    ongoing: '…',
    idle: '○',
  }
  // The fallback glyph colors, all four semantic states on the shared token
  // vocabulary. TASK-022 joined the done glyph to TOKEN_LABEL_SUCCESS (its
  // legacy #34c38f fallback, the color Tag's success tone reads): every
  // state now follows the host's label tokens.
  const color: Record<StateDotState, string> = {
    done: TOKEN_LABEL_SUCCESS,
    warning: TOKEN_LABEL_WARNING,
    error: TOKEN_LABEL_ERROR,
    ongoing: TOKEN_LABEL_TERTIARY,
    idle: TOKEN_LABEL_TERTIARY,
  }
  return (
    <span style={{ color: color[state] || 'inherit', width: 12, flex: 'none' }} aria-hidden="true">
      {glyph[state] || '○'}
    </span>
  )
}

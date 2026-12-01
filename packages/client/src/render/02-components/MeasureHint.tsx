/**
 * MeasureHint is the not-measured hint line under the meter: it reads while
 * the meter is unpriced, the model scan found models to price against, and
 * the draft names no selected model (the three-part gate the card drew
 * inline). With a model picked, or a priced meter, the estimate needs no
 * advice and the line renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/MeasureHint
 */

import type { CSSProperties, ReactNode } from 'react'
import type { MeterModel } from 'dsh-plugin-local-infer/ui'
import type { TextTable } from '../../text.ts'
import { react } from '../react.ts'

// The hint line. Its color hand-writes the --dsw-alias-label-tertiary
// token (the spelling the card's inline draw carried); TASK-022 owns the
// token-spelling reconciliation, and the value renders as it always has.
const HINT_STYLE: CSSProperties = {
  fontSize: 12,
  color: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
}

export interface MeasureHintProps {
  // The meter's estimate source: the hint reads only over 'not-measured'.
  source: MeterModel['source']
  // Whether the summary lists any model: without models to price, the
  // advice is moot.
  hasModels: boolean
  // Whether the draft names a selected model: a selection prices the meter.
  hasModel: boolean
  t: TextTable
}

/** MeasureHint renders the pick-a-model hint under an unpriced meter. */
export function MeasureHint(props: MeasureHintProps): ReactNode {
  const { source, hasModels, hasModel, t } = props
  if (source !== 'not-measured' || !hasModels || hasModel) {
    return null
  }
  return <div style={HINT_STYLE}>{t.measureHint}</div>
}

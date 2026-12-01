/**
 * The Tag atom: the guarded DSH Tag renderer, drawing the seed Tag (a rounded
 * semantic pill) when the host provides the primitives and the card's tone-
 * tinted native pill otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native span renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Tag
 */

import type { CSSProperties, ReactNode } from 'react'
import type { StepTone } from '../../store/progress.ts'
import { getPrimitivesModule } from '../primitives-seam.ts'
import { react } from '../react.ts'

// The native Tag fallback's base chrome: a compact rounded pill the step
// chips and any future tag read as. The tone layer (the tagToneStyle map)
// paints the semantic color on top.
const TAG_BASE_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  height: 20,
  padding: '0 8px',
  borderRadius: 10,
  fontSize: 11,
  lineHeight: 1,
  whiteSpace: 'nowrap',
}

// The native Tag fallback's tone layer: the semantic fill and label the four
// step tones read as, on the --dsw token families with a legacy fallback.
const TAG_TONE_STYLES: Record<StepTone, CSSProperties> = {
  success: {
    color: 'var(--dsw-alias-label-success, #34c38f)',
    background: 'var(--dsw-alias-fill-success, rgba(52,195,143,0.12))',
  },
  info: {
    color: 'var(--dsw-alias-accent, #0a84ff)',
    background: 'var(--dsw-alias-fill-accent, rgba(10,132,255,0.12))',
  },
  quiet: {
    color: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
    background: 'var(--dsw-alias-background-tertiary, rgba(128,128,128,0.08))',
  },
  danger: {
    color: 'var(--dsw-alias-label-error, #ff3b30)',
    background: 'var(--dsw-alias-fill-error, rgba(255,59,48,0.12))',
  },
}

// The DSH Tag atom (a rounded semantic pill) with the card's native pill as
// the fallback a host without the seed keeps. The tone drives the semantic
// color; the seed's Tag takes the same tone contract.
export function renderTag(tone: StepTone, children: ReactNode): ReactNode {
  const primitives = getPrimitivesModule()
  if (primitives && typeof primitives.Tag === 'function') {
    return react.createElement(primitives.Tag, { tone }, children) as ReactNode
  }
  return <span style={{ ...TAG_BASE_STYLE, ...TAG_TONE_STYLES[tone] }}>{children}</span>
}

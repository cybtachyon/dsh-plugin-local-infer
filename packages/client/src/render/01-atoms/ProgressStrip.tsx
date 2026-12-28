/**
 * The ProgressStrip atom: the guarded progress renderer the 'getting' control
 * draws, taking the seed Progress when the host provides one and the native
 * track-and-fill divs on the --dsw tokens otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time. The
 * installed primitives seed (0.2.3-alpha.3) exports no Progress component,
 * so that guard stays a fallback for a future seed and the native strip is
 * what renders today.
 * @module dsh-plugin-local-infer/client/render/01-atoms/ProgressStrip
 */

import type { CSSProperties, ReactNode } from 'react'
import { TOKEN_ACCENT, TOKEN_FILL_LAYER_1 } from '../00-global/tokens.ts'
import type { GetProgressState } from '../../store/progress.ts'
import { getPrimitivesComponent } from '../primitives-seam.ts'
import { react } from '../react.ts'

// The thin progress strip the 'getting' title-bar control renders: a 4px
// rounded track the download fill grows through. The track reads the layer-1
// background token the inputs read, the fill reads the accent token, so the
// strip sits in the page with the card's own controls in both themes. The
// primitives package exports no Progress component, so the strip is a custom
// native control on these tokens (this atom's renderProgressStrip guards a
// future seed Progress member against it). Exported for the spec
// (tests/primitives.spec.ts) that pins the track.
export const PROGRESS_STRIP_TRACK: CSSProperties = {
  flex: 1,
  minWidth: 80,
  height: 4,
  borderRadius: 2,
  overflow: 'hidden',
  background: TOKEN_FILL_LAYER_1,
}

// clampPercent clamps a percent value to the 0-100 range the progress strip
// spans, so an out-of-range bar update (a parser edge) never overflows the
// track. The strip's fill width and its aria-valuenow share it. Exported for
// the spec (tests/render-styles.spec.ts) that pins the clamp.
export function clampPercent(percent: number): number {
  return Math.max(0, Math.min(100, percent))
}

// progressStripFillStyle renders the strip's fill: the accent bar whose width
// is the percent complete, clamped to the 0-100 range the track spans.
// Module-private: only this atom's strip draws it.
function progressStripFillStyle(percent: number): CSSProperties {
  return {
    height: '100%',
    width: clampPercent(percent) + '%',
    background: TOKEN_ACCENT,
  }
}

// The 'getting' control's thin progress strip: the seed Progress when the
// host provides one (the current primitives package exports no Progress, so
// the guard stays a fallback for a future seed), the native track-and-fill
// divs on the --dsw tokens otherwise. A null state renders nothing: the
// readout alone carries the branch before the first bar update lands.
export function renderProgressStrip(progress: GetProgressState | null | undefined): ReactNode {
  if (progress === null || progress === undefined) {
    return null
  }
  const seed = getPrimitivesComponent('Progress')
  if (seed !== null) {
    return react.createElement(seed, { value: progress.percent }) as ReactNode
  }
  return (
    <div
      style={PROGRESS_STRIP_TRACK}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clampPercent(progress.percent)}
    >
      <div style={progressStripFillStyle(progress.percent)} />
    </div>
  )
}

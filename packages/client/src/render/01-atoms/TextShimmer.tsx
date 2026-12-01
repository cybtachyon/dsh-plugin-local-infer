/**
 * The TextShimmer atom: the guarded DSH TextShimmer renderer, drawing the seed
 * TextShimmer (a label with a sweeping highlight) when the host provides the
 * primitives and the card's CSS shimmer span otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native span renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/TextShimmer
 */

import type { CSSProperties, ReactNode } from 'react'
import { getPrimitivesModule } from '../primitives-seam.ts'
import { react } from '../react.ts'

// The native TextShimmer fallback: a background-clip text gradient that
// sweeps across the label, the running step chip's live read. The keyframe
// (dsh-local-infer-shimmer) is injected by the global Keyframes element
// (../00-global/keyframes.ts).
const SHIMMER_TEXT_STYLE: CSSProperties = {
  display: 'inline-block',
  background:
    'linear-gradient(90deg, var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8)) 30%, var(--dsw-alias-label-primary, #1d1d1f) 50%, var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8)) 70%)',
  backgroundSize: '200% 100%',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  animation: 'dsh-local-infer-shimmer 1.6s linear infinite',
}

// The DSH TextShimmer atom (a label with a sweeping highlight) with the
// card's CSS shimmer span as the fallback a host without the seed keeps. The
// running step chip wraps its label in it, so the live step reads as moving.
export function renderTextShimmer(children: ReactNode): ReactNode {
  const primitives = getPrimitivesModule()
  if (primitives && typeof primitives.TextShimmer === 'function') {
    return react.createElement(primitives.TextShimmer, null, children) as ReactNode
  }
  return <span style={SHIMMER_TEXT_STYLE}>{children}</span>
}

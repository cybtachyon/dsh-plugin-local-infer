/**
 * The global CSS keyframes: the @keyframes text the card injects once,
 * through the Keyframes element a layout renders at its root. Both
 * animations are read by more than one atom (the Throbber's border spin,
 * the TextShimmer's background sweep), so they are broadly-applied CSS
 * owned by the global tier, not by any single atom.
 *
 * The keyframe names are the contract with the atoms: an atom's
 * `animation:` string resolves them by name, so a rename here must rename
 * there in the same change.
 *
 * The import of the react seam (settled in the TASK-004 review) is not an
 * upward tier import: the seams sit outside the numbered tiers so any tier,
 * this one included, renders through them (Questionnaire Q6). Keeping the
 * element beside the CSS it carries is what lets a layout render
 * <Keyframes /> without ever writing a <style>.
 * @module dsh-plugin-local-infer/client/render/00-global/keyframes
 */

import type { ReactNode } from 'react'
import { react } from '../react.ts'

// The whole injected sheet: spin turns the Throbber's border ring, shimmer
// walks the TextShimmer's background gradient from right to left.
export const KEYFRAMES_CSS =
  '@keyframes dsh-local-infer-spin { to { transform: rotate(360deg); } }' +
  '@keyframes dsh-local-infer-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }'

// The element carrying the sheet into the page, so a layout renders
// <Keyframes /> and never writes a <style> or CSS itself. The element is
// built at render time through the react seam: the module loads before the
// bootstrap wires react, and a module-scope createElement would throw there.
export function Keyframes(): ReactNode {
  return react.createElement('style', null, KEYFRAMES_CSS) as ReactNode
}

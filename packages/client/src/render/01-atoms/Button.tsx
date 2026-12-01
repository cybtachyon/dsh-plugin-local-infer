/**
 * The Button atom: the guarded DSH Button renderer, drawing the seed Button
 * when the host provides the primitives and the card's inline button it
 * replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the ref stays null and the
 * native button renders on a host whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Button
 */

import type { ReactNode } from 'react'
import { GHOST_BUTTON, PRIMARY_BUTTON } from '../00-global/tokens.ts'
import { getPrimitivesModule } from '../primitives-seam.ts'
import { react } from '../react.ts'

// The card's compact button variants. size stays the sm control: the card is
// a 28px context.
export type ButtonVariant = 'primary' | 'ghost'

// The DSH Button atom (the --dsw-alias-button-* token families) with the
// card's inline button as the fallback a host without the seed keeps.
export function renderButton(
  variant: ButtonVariant | undefined,
  buttonProps: Record<string, unknown>,
  children: unknown,
): ReactNode {
  const primitives = getPrimitivesModule()
  if (primitives && typeof primitives.Button === 'function') {
    return react.createElement(
      primitives.Button,
      { variant, size: 'sm', type: 'button', ...buttonProps },
      children,
    ) as ReactNode
  }
  return react.createElement(
    'button',
    { type: 'button', style: variant === 'primary' ? PRIMARY_BUTTON : GHOST_BUTTON, ...buttonProps },
    children,
  ) as ReactNode
}

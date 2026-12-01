/**
 * The card's single-owner style constants: each style here is read by one
 * renderer, and stays here until the refactor task that moves its owner. The
 * shared design-token vocabulary and the styles two or more renderers read
 * live in render/00-global/tokens.ts, which this module draws from.
 *
 * Every value reads a --dsw-* design token with a legacy fallback, so the
 * card sits in the page with the host's own controls and the bundle keeps
 * rendering on a host without the token family. The constants are plain
 * data (the react and ui imports are type-only and erased at bundle time),
 * so the artifact stays free of a third platform require.
 * @module dsh-plugin-local-infer/client/styles
 */

import type { CSSProperties } from 'react'
import type { WarningTone } from 'dsh-plugin-local-infer/ui'
import {
  TOKEN_FILL_ERROR,
  TOKEN_FILL_WARNING,
  TOKEN_LABEL_ERROR,
  TOKEN_LABEL_PRIMARY,
  TOKEN_LABEL_WARNING,
  TOKEN_RADIUS_XL,
  TOKEN_STROKE,
} from './render/00-global/tokens.ts'

// The card frame reads the DSH settings-card tokens the Plugins page
// cards use (0.5px stroke, xl radius, the settings-card fill), so the
// bundle's config card sits in the page with the inventory cards. The
// legacy tokens stay as fallbacks for a host without the settings-card
// family.
export const CARD_STYLE: CSSProperties = {
  border: '0.5px solid var(--dsw-alias-settings-card-stroke, ' + TOKEN_STROKE + ')',
  borderRadius: TOKEN_RADIUS_XL,
  background:
    'var(--dsw-alias-settings-card-fill, var(--dsw-alias-background-secondary, rgba(128,128,128,0.06)))',
  padding: 16,
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  fontSize: 13,
  color: TOKEN_LABEL_PRIMARY,
}

// The VRAM verdict banner: red when the estimate is over the card's
// budget, amber when it fits.
export function BANNER_STYLE(status: string): CSSProperties {
  return {
    padding: '8px 12px',
    borderRadius: 8,
    fontSize: 12,
    background: status === 'over' ? TOKEN_FILL_ERROR : TOKEN_FILL_WARNING,
    color: status === 'over' ? TOKEN_LABEL_ERROR : TOKEN_LABEL_WARNING,
  }
}

// The guideline warning banner. The tone follows the worst level the
// warning model carries: red for an error, amber for a warning, neutral
// for info, the same contract the warnings render model tests pin.
export function WARNING_BANNER_STYLE(tone: WarningTone): CSSProperties {
  return {
    padding: '8px 12px',
    borderRadius: 8,
    fontSize: 12,
    lineHeight: 1.5,
    background:
      tone === 'red'
        ? TOKEN_FILL_ERROR
        : tone === 'amber'
          ? TOKEN_FILL_WARNING
          : 'var(--dsw-alias-fill-quaternary, rgba(128,128,128,0.08))',
    color:
      tone === 'red'
        ? TOKEN_LABEL_ERROR
        : tone === 'amber'
          ? TOKEN_LABEL_WARNING
          : 'inherit',
  }
}

export const FOOTER_STYLE: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 8,
  marginTop: 4,
}

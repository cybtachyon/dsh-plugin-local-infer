/**
 * The card's legacy style shim: CARD_STYLE is all that remains, and it stays
 * here until the layout-tier task moves it to its owner. The shared design-
 * token vocabulary and the styles two or more renderers read live in
 * render/00-global/tokens.ts, which this module draws from. The banner and
 * footer constants left for the components that read them
 * (render/02-components/VerdictBanner, GuidelineBanner, and Footer).
 *
 * Every value reads a --dsw-* design token with a legacy fallback, so the
 * card sits in the page with the host's own controls and the bundle keeps
 * rendering on a host without the token family. The constants are plain
 * data (the react and ui imports are type-only and erased at bundle time),
 * so the artifact stays free of a third platform require.
 * @module dsh-plugin-local-infer/client/styles
 */

import type { CSSProperties } from 'react'
import { TOKEN_LABEL_PRIMARY, TOKEN_RADIUS_XL, TOKEN_STROKE } from './render/00-global/tokens.ts'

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

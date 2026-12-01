/**
 * GuidelineBanner is the fired-guideline summary banner: the count line
 * (one or many guidelines fired) over the fired rules' messages, painted
 * with the tone of the worst level the warning model carries. A hidden
 * banner renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/GuidelineBanner
 */

import type { CSSProperties, ReactNode } from 'react'
import type { WarningBannerModel, WarningTone } from 'dsh-plugin-local-infer/ui'
import {
  TOKEN_FILL_ERROR,
  TOKEN_FILL_WARNING,
  TOKEN_LABEL_ERROR,
  TOKEN_LABEL_WARNING,
} from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import { react } from '../react.ts'

// The guideline warning banner. The tone follows the worst level the
// warning model carries: red for an error, amber for a warning, neutral
// for info, the same contract the warnings render model tests pin. The
// neutral fill is the fill-quaternary read, the vocabulary's only one:
// no tokens.ts member is warranted for a single site.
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

// The count line: the lead sentence above the fired rules, 4 px off them.
const COUNT_LINE_STYLE: CSSProperties = { fontWeight: 600, marginBottom: 4 }

export interface GuidelineBannerProps {
  // The summary's banner model: hidden, null, or absent renders nothing.
  banner: WarningBannerModel | null | undefined
  t: TextTable
}

/** GuidelineBanner renders the fired-guideline count and messages. */
export function GuidelineBanner(props: GuidelineBannerProps): ReactNode {
  const { banner, t } = props
  if (banner === null || banner === undefined || !banner.visible) {
    return null
  }
  return (
    <div
      style={WARNING_BANNER_STYLE(
        banner.level === 'error' ? 'red' : banner.level === 'warn' ? 'amber' : 'neutral',
      )}
    >
      <div style={COUNT_LINE_STYLE}>
        {banner.count +
          ' ' +
          (banner.count === 1 ? t.guidelineOne : t.guidelineMany) +
          ' ' +
          t.fired}
      </div>
      {banner.warnings.map((warning) => (
        <div key={warning.id}>{warning.message}</div>
      ))}
    </div>
  )
}

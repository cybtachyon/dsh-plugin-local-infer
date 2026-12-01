/**
 * VerdictBanner is the VRAM verdict block: the over or tight estimate's
 * detail sentence under the meter. Any other verdict status (fits,
 * not-measured) renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/VerdictBanner
 */

import type { CSSProperties, ReactNode } from 'react'
import type { LocalInferSummary } from 'dsh-plugin-local-infer/ui'
import {
  TOKEN_FILL_ERROR,
  TOKEN_FILL_WARNING,
  TOKEN_LABEL_ERROR,
  TOKEN_LABEL_WARNING,
} from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import { react } from '../react.ts'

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

export interface VerdictBannerProps {
  // The summary's verdict: only the over and tight statuses render.
  verdict: LocalInferSummary['verdict'] | null | undefined
  t: TextTable
}

/** VerdictBanner renders the over or tight verdict sentence. */
export function VerdictBanner(props: VerdictBannerProps): ReactNode {
  const { verdict, t } = props
  if (
    verdict === null ||
    verdict === undefined ||
    (verdict.status !== 'over' && verdict.status !== 'tight')
  ) {
    return null
  }
  return (
    <div style={BANNER_STYLE(verdict.status)}>
      {(verdict.status === 'over' ? t.over : t.tight) + ': ' + verdict.detail}
    </div>
  )
}

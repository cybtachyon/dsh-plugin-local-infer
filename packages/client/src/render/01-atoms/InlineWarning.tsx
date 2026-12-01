/**
 * The InlineWarning atom: the per-field warning line drawn under the form
 * field its guideline anchored to, painted in the same tone contract as the
 * banner. One element per warning; the owner carries the list key.
 * @module dsh-plugin-local-infer/client/render/01-atoms/InlineWarning
 */

import type { CSSProperties, ReactNode } from 'react'
import type { WarningModel, WarningTone } from 'dsh-plugin-local-infer/ui'
import { TOKEN_LABEL_ERROR, TOKEN_LABEL_TERTIARY, TOKEN_LABEL_WARNING } from '../00-global/tokens.ts'
import { react } from '../react.ts'

// The per-field inline warning line, painted in the same tone contract
// as the banner.
export function INLINE_WARNING_STYLE(tone: WarningTone): CSSProperties {
  return {
    fontSize: 11,
    marginTop: 2,
    color:
      tone === 'red'
        ? TOKEN_LABEL_ERROR
        : tone === 'amber'
          ? TOKEN_LABEL_WARNING
          : TOKEN_LABEL_TERTIARY,
  }
}

export interface InlineWarningProps {
  warning: WarningModel
}

/** InlineWarning renders one anchored guideline warning line. */
export function InlineWarning(props: InlineWarningProps): ReactNode {
  const { warning } = props
  return <div style={INLINE_WARNING_STYLE(warning.tone)}>{warning.message}</div>
}

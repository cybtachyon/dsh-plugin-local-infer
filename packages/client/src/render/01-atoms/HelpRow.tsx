/**
 * The HelpRow atom: the per-field description line a form row draws while
 * the help toggle is on. An empty text renders nothing, so callers gate on
 * the toggle only.
 * @module dsh-plugin-local-infer/client/render/01-atoms/HelpRow
 */

import type { CSSProperties, ReactNode } from 'react'
import { TOKEN_LABEL_TERTIARY } from '../00-global/tokens.ts'
import { react } from '../react.ts'

// The per-field description line: it sits under the input column (the
// 120px label plus the 8px row gap) in the tertiary label the disabled
// reason reads, so a two-line description stays a quiet annotation.
const HELP_ROW_STYLE: CSSProperties = {
  fontSize: 11,
  lineHeight: 1.4,
  marginTop: 2,
  marginLeft: 128,
  color: TOKEN_LABEL_TERTIARY,
}

export interface HelpRowProps {
  text: string | null | undefined
}

/** HelpRow renders one quiet description line; an empty text is nothing. */
export function HelpRow(props: HelpRowProps): ReactNode {
  const { text } = props
  if (text === null || text === undefined || text === '') {
    return null
  }
  return <div style={HELP_ROW_STYLE}>{text}</div>
}

/**
 * UnsureBanner is the card-top warning the summary shows when no provider is
 * confirmed running but one reads as unsure: the message plus the read-only
 * kill commands for the engine processes the detector saw holding VRAM. No
 * banner data, no render.
 * @module dsh-plugin-local-infer/client/render/02-components/UnsureBanner
 */

import type { CSSProperties, ReactNode } from 'react'
import type { LocalInferSummary } from 'dsh-plugin-local-infer/ui'
import { TOKEN_FONT_MONO, TOKEN_LABEL_PRIMARY } from '../00-global/tokens.ts'
import { react } from '../react.ts'

// The banner box: a secondary surface under the card's own fill. The
// surface-secondary and stroke-secondary reads are the vocabulary's only
// ones (this banner alone paints the box): no tokens.ts members are
// warranted for single-site tokens.
const UNSURE_BANNER_STYLE: CSSProperties = {
  marginBottom: 12,
  padding: 12,
  borderRadius: 8,
  backgroundColor: 'var(--dsw-alias-surface-secondary, rgba(0,0,0,0.04))',
  border: '1px solid var(--dsw-alias-stroke-secondary, rgba(0,0,0,0.08))',
}

// The message line: the wrapped sentence. TASK-022 settled the
// 0.8-versus-0.85 label-primary pair on TOKEN_LABEL_PRIMARY's fallback;
// the banner body is card-top lead text, the same role the card frame
// colors with the constant.
const MESSAGE_STYLE: CSSProperties = {
  fontSize: 12,
  lineHeight: 1.5,
  color: TOKEN_LABEL_PRIMARY,
  whiteSpace: 'pre-line',
}

// The kill-commands box: the read-only mono text area, vertically
// resizable. TASK-022 folded its hand-spelled font-mono read (the bare
// monospace fallback) into TOKEN_FONT_MONO, the family the install block
// and the command rows already read.
const KILL_COMMANDS_STYLE: CSSProperties = {
  marginTop: 8,
  width: '100%',
  minHeight: 48,
  fontSize: 11,
  fontFamily: TOKEN_FONT_MONO,
  colorScheme: 'light dark',
  resize: 'vertical',
}

export interface UnsureBannerProps {
  // The unsure banner from the summary: null when no provider reads unsure.
  banner: LocalInferSummary['unsureBanner']
}

/** UnsureBanner renders the message-plus-kill-commands banner. */
export function UnsureBanner(props: UnsureBannerProps): ReactNode {
  const { banner } = props
  if (banner === null || banner === undefined) {
    return null
  }
  return (
    <div style={UNSURE_BANNER_STYLE}>
      <div style={MESSAGE_STYLE}>{banner.message}</div>
      {banner.killCommands.length > 0 ? (
        <textarea readOnly value={banner.killCommands.join('\n')} style={KILL_COMMANDS_STYLE} />
      ) : null}
    </div>
  )
}

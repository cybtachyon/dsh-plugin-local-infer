/**
 * ModelStatusRow is the absent-model status block under the model rows:
 * with the hf CLI detected it names the download command beside the
 * Download button (the store's download cell drives the busy read); without
 * the CLI it shows the install link. A present model, or a model the status
 * read model never named, renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/ModelStatusRow
 */

import type { CSSProperties, ReactNode } from 'react'
import type { LocalInferSummary } from 'dsh-plugin-local-infer/ui'
import { COMMAND_ROW_STYLE, COMMAND_TEXT_STYLE, TOKEN_ACCENT } from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import type { ActionState } from '../../store/types.ts'
import { ProcessButton } from '../01-atoms/ProcessButton.tsx'
import { react } from '../react.ts'

// The no-CLI line: the copy plus install link (an element, not the
// StatusNote's plain text), 4 px under the field.
const NOTE_LINE_STYLE: CSSProperties = { fontSize: 12, marginTop: 4 }

// The install link.
const LINK_STYLE: CSSProperties = { color: TOKEN_ACCENT }

export interface ModelStatusRowProps {
  // The model-status read model: null while the selected model has no
  // default entry to probe.
  status: LocalInferSummary['modelStatus']
  // The store's download cell: pending reads as the busy button.
  cell: ActionState
  // The download driver: the card's performDownload call.
  onDownload: () => void
  t: TextTable
}

/** ModelStatusRow renders the absent-model command-plus-download row. */
export function ModelStatusRow(props: ModelStatusRowProps): ReactNode {
  const { status, cell, onDownload, t } = props
  if (status === null || status === undefined || status.present) {
    return null
  }
  if (status.hfCli) {
    return (
      <div style={COMMAND_ROW_STYLE}>
        <span style={COMMAND_TEXT_STYLE}>{t.hfCliDetected + ' ' + status.downloadCommand}</span>
        <ProcessButton
          busy={cell.status === 'pending'}
          label={t.download}
          busyLabel={t.downloading}
          variant="ghost"
          onClick={onDownload}
        />
      </div>
    )
  }
  return (
    <div style={NOTE_LINE_STYLE}>
      {t.noHfCli + ' '}
      <a href={status.url} target="_blank" rel="noreferrer" style={LINK_STYLE}>
        {status.url}
      </a>
    </div>
  )
}

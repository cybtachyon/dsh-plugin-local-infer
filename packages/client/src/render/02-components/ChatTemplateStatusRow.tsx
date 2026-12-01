/**
 * The chat-template status row: the absent-template hint that shows while
 * the selected template is missing from the model directory. With the hf
 * CLI detected it names the download command and offers the Download
 * button (the useChatTemplateAutoDownload effect fires that download
 * first); without the CLI it shows the command as copyable text, the same
 * command the System dependencies box carries. A present template renders
 * nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/ChatTemplateStatusRow
 */

import type { ReactNode } from 'react'
import type { ChatTemplateStatusModel } from 'dsh-plugin-local-infer/ui'
import { COMMAND_ROW_STYLE, COMMAND_TEXT_STYLE } from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import type { ActionState } from '../../store/types.ts'
import { ProcessButton } from '../01-atoms/ProcessButton.tsx'
import { react } from '../react.ts'
import { StatusNote } from './StatusNote.tsx'

export interface ChatTemplateStatusRowProps {
  status: ChatTemplateStatusModel
  // The store's template-download cell: pending reads as the busy button,
  // ok and error read as the note line beneath the row.
  cell: ActionState
  onDownload: () => void
  t: TextTable
}

/**
 * ChatTemplateStatusRow renders the absent-template hint. It shows while
 * the selected template is missing from the model directory: with the hf
 * CLI detected it names the download command and offers the Download
 * button (the auto-download effect fires it first); without the CLI it
 * shows the command as copyable text, the same command the System
 * dependencies box carries. A present template renders nothing.
 */
export function ChatTemplateStatusRow(props: ChatTemplateStatusRowProps): ReactNode {
  const { status, cell, onDownload, t } = props
  if (status.present) {
    return null
  }
  const busy = cell.status === 'pending'
  // The cell detail stays neutral (the route's error, or the timeout
  // marker); the note maps it to the localized copy here.
  const note =
    cell.status === 'ok'
      ? t.templateDownloaded
      : cell.status === 'error'
        ? t.templateDownloadFailed + (cell.detail !== '' ? ': ' + cell.detail : '')
        : ''
  return (
    <div>
      <div style={COMMAND_ROW_STYLE}>
        <span style={COMMAND_TEXT_STYLE}>
          {(status.hfCli ? t.hfCliDetected : t.noHfCli) + ' ' + status.downloadCommand}
        </span>
        {status.hfCli ? (
          <ProcessButton
            busy={busy}
            label={t.templateDownload}
            busyLabel={t.templateDownloading}
            variant="ghost"
            onClick={onDownload}
          />
        ) : null}
      </div>
      {note !== '' ? <StatusNote text={note} /> : null}
    </div>
  )
}

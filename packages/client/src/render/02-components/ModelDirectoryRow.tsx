/**
 * ModelDirectoryRow is the Model directory form row: the label, the
 * TextInput bound to the draft's modelDirectory override, and the help row.
 * An empty field means the derived default: the placeholder shows the
 * resolved directory the summary derives per read, so the effective path
 * stays visible without being stored as an override. The card keeps the
 * directory driver (the first-default model auto-fill).
 * @module dsh-plugin-local-infer/client/render/02-components/ModelDirectoryRow
 */

import type { ReactNode } from 'react'
import { LABEL_STYLE, ROW_STYLE } from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import { HelpRow } from '../01-atoms/HelpRow.tsx'
import { TextInput } from '../01-atoms/TextInput.tsx'
import { react } from '../react.ts'

export interface ModelDirectoryRowProps {
  // The draft's modelDirectory override, stringified (an absent override
  // reads as the empty field).
  value: string
  // The summary's resolved model directory, the empty-field placeholder.
  // Unknown-typed: the card renders the summary as it arrived over the
  // wire, so the row guards the read.
  modelDirectory: unknown
  // The directory driver: the card's onModelDirectory (trim, store, and
  // auto-fill the first default model).
  onDirectory: (value: string) => void
  help: boolean
  t: TextTable
}

/** ModelDirectoryRow renders the model-directory input row. */
export function ModelDirectoryRow(props: ModelDirectoryRowProps): ReactNode {
  const { value, modelDirectory, onDirectory, help, t } = props
  return (
    <div>
      <div style={ROW_STYLE}>
        <label style={LABEL_STYLE}>{t.modelDirectory}</label>
        <TextInput
          value={value}
          // An empty field means the derived default: the placeholder shows
          // the resolved directory (the override, the hf download snapshot,
          // or the hub cache root) the summary derives per read, so the
          // effective path stays visible without being stored as an
          // override.
          placeholder={
            typeof modelDirectory === 'string' && modelDirectory !== ''
              ? modelDirectory
              : t.dirPlaceholder
          }
          onChange={onDirectory}
        />
      </div>
      {help ? <HelpRow text={t.modelDirHelp} /> : null}
    </div>
  )
}

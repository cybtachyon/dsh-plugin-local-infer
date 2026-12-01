/**
 * EnginePlatformSection is the Engine platform section: the checkout
 * directory and fork rows plus the build-method-dependent row (the Build
 * commands override in local build mode, the Docker tag override in docker
 * build mode, one at a time), each seeded with the engine's own default as
 * the placeholder. The values ride the draft's platform map, not the
 * config; the card keeps the platform driver.
 * @module dsh-plugin-local-infer/client/render/02-components/EnginePlatformSection
 */

import type { ReactNode } from 'react'
import type { LocalInferSummary, StoredPlatformConfig } from 'dsh-plugin-local-infer/ui'
import { LABEL_STYLE, ROW_STYLE, SECTION_STYLE } from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import { HelpRow } from '../01-atoms/HelpRow.tsx'
import { TextInput } from '../01-atoms/TextInput.tsx'
import { react } from '../react.ts'

// The engine entry the platform defaults are priced from, as the summary
// lists it.
type EngineEntry = LocalInferSummary['engines'][number]

export interface EnginePlatformSectionProps {
  // The draft's platform entry for the edited engine ({} while it carries
  // no platform edits).
  enginePlatform: StoredPlatformConfig
  // The edited engine's entry: the source of the row placeholders' defaults.
  engineEntry: EngineEntry | undefined
  // The effective build mode: it picks the build-commands vs docker-tag row.
  buildMode: string
  // The platform driver: one platform field to a value (an undefined value
  // clears the field).
  onPlatform: (field: string, value: string | undefined) => void
  help: boolean
  t: TextTable
}

/**
 * EnginePlatformSection renders the Engine platform section's header and
 * its input rows.
 */
export function EnginePlatformSection(props: EnginePlatformSectionProps): ReactNode {
  const { enginePlatform, engineEntry, buildMode, onPlatform, help, t } = props
  return (
    <div>
      <div style={SECTION_STYLE}>{t.enginePlatform}</div>
      <div style={ROW_STYLE}>
        <label style={LABEL_STYLE}>{t.engineDirectory}</label>
        <TextInput
          value={
            typeof enginePlatform.engineDirectory === 'string'
              ? enginePlatform.engineDirectory
              : ''
          }
          // An empty field means the plugin's default checkout home
          // (~/.cache/dsh/infer/<engine>): the placeholder names the real
          // path so the effective location shows without being stored into
          // the platform config.
          placeholder={
            engineEntry?.defaultEngineDirectory !== undefined
              ? engineEntry.defaultEngineDirectory
              : t.dirPlaceholder
          }
          onChange={(value: string) =>
            onPlatform('engineDirectory', value === '' ? undefined : value)
          }
        />
      </div>
      {help ? <HelpRow text={t.engineDirHelp} /> : null}
      <div style={ROW_STYLE}>
        <label style={LABEL_STYLE}>{t.engineFork}</label>
        <TextInput
          value={
            typeof enginePlatform.engineFork === 'string' ? enginePlatform.engineFork : ''
          }
          placeholder={t.forkPlaceholder}
          onChange={(value: string) => onPlatform('engineFork', value === '' ? undefined : value)}
        />
      </div>
      {help ? <HelpRow text={t.engineForkHelp} /> : null}
      {buildMode === 'local' ? (
        <div>
          <div style={ROW_STYLE}>
            <label style={LABEL_STYLE}>{t.buildCommands}</label>
            <TextInput
              value={
                typeof enginePlatform.buildCommands === 'string'
                  ? enginePlatform.buildCommands
                  : ''
              }
              placeholder={
                engineEntry?.defaultBuildCommand !== undefined
                  ? engineEntry.defaultBuildCommand
                  : ''
              }
              onChange={(value: string) =>
                onPlatform('buildCommands', value === '' ? undefined : value)
              }
            />
          </div>
          {help ? <HelpRow text={t.buildCommandsHelp} /> : null}
        </div>
      ) : null}
      {buildMode === 'docker' ? (
        <div>
          <div style={ROW_STYLE}>
            <label style={LABEL_STYLE}>{t.dockerTag}</label>
            <TextInput
              value={
                typeof enginePlatform.dockerTag === 'string' ? enginePlatform.dockerTag : ''
              }
              placeholder={
                engineEntry?.defaultDockerTag !== undefined ? engineEntry.defaultDockerTag : ''
              }
              onChange={(value: string) => onPlatform('dockerTag', value === '' ? undefined : value)}
            />
          </div>
          {help ? <HelpRow text={t.dockerTagHelp} /> : null}
        </div>
      ) : null}
    </div>
  )
}

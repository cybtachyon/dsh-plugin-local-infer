/**
 * The per-chat Orchestrator mode table: the composer drop-down's four rows
 * (mode id, label key, seed glyph) in the host's
 * ORCHESTRATION_SESSION_MODES order, None first. The composer seat
 * (../03-layouts/OrchestrationModeControl.tsx) renders this table, and its
 * spec pins the ids, labels, and glyphs through the rendered rows. The client
 * bundle cannot value-import the node-side orchestrator package (its module
 * graph pulls node:fs and node:path into the browser artifact), so this list
 * and the host's array change together by hand. The Orchestrator card's dir
 * drop-down is a different, three-entry domain (the package setting has no
 * None): the card renders its own DIR_MODE_ROWS, also in the host's order.
 * @module dsh-plugin-local-infer/client/render/00-global/session-modes
 */

import type { TextTable } from '../../text.ts'

// The seed members the four rows draw their glyphs from. The installed
// primitives package exports all four (measured against its lib/index.js
// export list); a host whose seed lacks one renders that row and its trigger
// label without a glyph.
type SessionModeGlyph =
  | 'IconCloseCircleFillRegular'
  | 'IconBranchOutlineRegular'
  | 'IconClockOutlineRegular'
  | 'IconFolderOpenOutlineRegular'

// One drop-down row: the mode id, the label key that names it, and the glyph.
export interface SessionModeRow {
  id: string
  labelKey: keyof TextTable
  glyph: SessionModeGlyph
}

/**
 * ORCHESTRATION_SESSION_ROWS is the four-entry per-chat domain the composer
 * seat renders, None first: the host's session-mode.ts array owns the domain,
 * this table is the client's own rendering of the same four ids in the same
 * order.
 */
export const ORCHESTRATION_SESSION_ROWS: readonly SessionModeRow[] = [
  { id: 'none', labelKey: 'orchestratorModeNone', glyph: 'IconCloseCircleFillRegular' },
  { id: 'repo', labelKey: 'orchestratorModeRepo', glyph: 'IconBranchOutlineRegular' },
  { id: 'temp', labelKey: 'orchestratorModeTemp', glyph: 'IconClockOutlineRegular' },
  {
    id: 'override',
    labelKey: 'orchestratorModeOverride',
    glyph: 'IconFolderOpenOutlineRegular',
  },
]

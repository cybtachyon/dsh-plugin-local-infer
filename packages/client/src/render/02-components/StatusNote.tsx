/**
 * StatusNote is the one-line fontSize: 12 detail line the download, launch,
 * stop, and register blocks repeat under their action rows: the store
 * cell's ack or failure text. The caller gates on its cell and builds the
 * copy (each block names its own labels), so this component owns only the
 * line shape.
 * @module dsh-plugin-local-infer/client/render/02-components/StatusNote
 */

import type { CSSProperties, ReactNode } from 'react'
import { react } from '../react.ts'

// The detail line under an action row.
const NOTE_LINE_STYLE: CSSProperties = { fontSize: 12 }

export interface StatusNoteProps {
  // The whole line's text; the caller builds the label + ': ' + detail copy.
  text: string
}

/** StatusNote renders one 12px status detail line. */
export function StatusNote(props: StatusNoteProps): ReactNode {
  return <div style={NOTE_LINE_STYLE}>{props.text}</div>
}

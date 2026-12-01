/**
 * StatusNote is the one-line fontSize: 12 detail line the download, launch,
 * stop, and register blocks repeat under their action rows: the store
 * cell's ack or failure text. The caller gates on its cell and builds the
 * copy (each block names its own labels), so this component owns only the
 * line shape.
 * @module dsh-plugin-local-infer/client/render/02-components/StatusNote
 */
import type { ReactNode } from 'react';
export interface StatusNoteProps {
    text: string;
}
/** StatusNote renders one 12px status detail line. */
export declare function StatusNote(props: StatusNoteProps): ReactNode;
//# sourceMappingURL=StatusNote.d.ts.map

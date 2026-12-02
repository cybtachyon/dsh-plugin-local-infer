/**
 * StatusNote is the one-line fontSize: 12 detail line the download, launch,
 * stop, and register blocks repeat under their action rows: the store
 * cell's ack or failure text. The caller gates on its cell and builds the
 * copy (each block names its own labels), so this component owns only the
 * line shape. An optional tone paints the line with a label token (the
 * Orchestrator card's save note reads its error and saved states in the
 * error and secondary labels; store-cell lines keep the card's label).
 * @module dsh-plugin-local-infer/client/render/02-components/StatusNote
 */
import type { ReactNode } from 'react';
export interface StatusNoteProps {
    text: string;
    tone?: 'error' | 'secondary';
}
/** StatusNote renders one 12px status detail line, in a tone when given. */
export declare function StatusNote(props: StatusNoteProps): ReactNode;
//# sourceMappingURL=StatusNote.d.ts.map

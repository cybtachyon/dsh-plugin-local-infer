/**
 * The HelpRow atom: the per-field description line a form row draws while
 * the help toggle is on. An empty text renders nothing, so callers gate on
 * the toggle only.
 * @module dsh-plugin-local-infer/client/render/01-atoms/HelpRow
 */
import type { ReactNode } from 'react';
export interface HelpRowProps {
    text: string | null | undefined;
}
/** HelpRow renders one quiet description line; an empty text is nothing. */
export declare function HelpRow(props: HelpRowProps): ReactNode;
//# sourceMappingURL=HelpRow.d.ts.map

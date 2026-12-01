/**
 * CardHeader is the card's title row: the section heading on the left, the
 * refresh and help-toggle circle buttons on the right. The refresh
 * re-fetches the read model, and the toggle flips the help state and
 * persists it; the card owns both drivers and hands them as callbacks.
 * @module dsh-plugin-local-infer/client/render/02-components/CardHeader
 */
import type { ReactNode } from 'react';
import type { TextTable } from '../../text.ts';
export interface CardHeaderProps {
    help: boolean;
    onRefresh: () => void;
    onToggleHelp: () => void;
    t: TextTable;
}
/** CardHeader renders the title row with the refresh and help-toggle buttons. */
export declare function CardHeader(props: CardHeaderProps): ReactNode;
//# sourceMappingURL=CardHeader.d.ts.map

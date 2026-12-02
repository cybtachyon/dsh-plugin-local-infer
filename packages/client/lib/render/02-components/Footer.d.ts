/**
 * Footer is the card's Save row: the right-aligned buttons under the card
 * body. Save labels itself Saving while the save cell is pending; Discard
 * rolls the draft back to the stored values and renders only when the card
 * hands the discard driver (the Orchestrator card's Save row has no stored
 * draft to roll back and renders Save alone). The card owns the drivers and
 * hands them as callbacks.
 * @module dsh-plugin-local-infer/client/render/02-components/Footer
 */
import type { ReactNode } from 'react';
import type { TextTable } from '../../text.ts';
export interface FooterProps {
    savePending: boolean;
    onSave: () => void;
    onDiscard?: () => void;
    t: TextTable;
}
/** Footer renders the Save row, plus Discard when the card drives it. */
export declare function Footer(props: FooterProps): ReactNode;
//# sourceMappingURL=Footer.d.ts.map

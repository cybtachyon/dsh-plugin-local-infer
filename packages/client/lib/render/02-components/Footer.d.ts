/**
 * Footer is the card's Save row: the Discard and Save buttons, right
 * aligned under the card body. Save labels itself Saving while the save cell
 * is pending; Discard rolls the draft back to the stored values. The card
 * owns both drivers and hands them as callbacks.
 * @module dsh-plugin-local-infer/client/render/02-components/Footer
 */
import type { CSSProperties, ReactNode } from 'react';
import type { TextTable } from '../../text.ts';
export declare const FOOTER_STYLE: CSSProperties;
export interface FooterProps {
    savePending: boolean;
    onSave: () => void;
    onDiscard: () => void;
    t: TextTable;
}
/** Footer renders the Discard and Save row at the card's bottom. */
export declare function Footer(props: FooterProps): ReactNode;
//# sourceMappingURL=Footer.d.ts.map

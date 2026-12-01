/**
 * The CircleButton atom: the circular header button the card's title row
 * draws, the "?" help toggle and the refresh action. The active read is the
 * accent fill; the inactive read is the muted outline.
 * @module dsh-plugin-local-infer/client/render/01-atoms/CircleButton
 */
import type { CSSProperties, ReactNode } from 'react';
export declare function HELP_BUTTON_STYLE(active: boolean): CSSProperties;
export interface CircleButtonProps {
    active: boolean;
    title: string;
    ariaLabel?: string | undefined;
    pressed?: boolean | undefined;
    onClick: () => void;
    children?: ReactNode;
}
/** CircleButton renders one 20px round header button carrying its glyph. */
export declare function CircleButton(props: CircleButtonProps): ReactNode;
//# sourceMappingURL=CircleButton.d.ts.map

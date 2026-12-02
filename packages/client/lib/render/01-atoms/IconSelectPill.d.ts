/**
 * The icon-leading selector: the composer-shaped trigger (leading glyph +
 * label + chevron, borderless and 28 px tall) plus the host's Menu opening
 * upward, the same composition the host's own permission control seats in the
 * composer tool row.
 *
 * SelectPill keeps the card's 36 px filled pill; this atom serves the compact
 * composer seat, where the trigger sits bare in a host row and collapses its
 * label at that row's narrow width (the deliberate split is recorded on
 * SelectPill's header). The Menu list carries the host's own CSS, so the
 * trigger is the only chrome this atom adds (injectStyles). One hook state
 * (the open flag) per control, so the component sits at module level.
 * @module dsh-plugin-local-infer/client/render/01-atoms/IconSelectPill
 */
import type { ComponentType } from 'react';
import type { SelectItem } from './SelectPill.tsx';
type ComponentLike = ComponentType<Record<string, unknown>>;
export interface IconSelectItem extends SelectItem {
    Glyph?: ComponentLike | undefined;
}
export interface IconSelectPillProps {
    Menu: ComponentLike;
    Chevron?: ComponentLike | undefined;
    Glyph?: ComponentLike | undefined;
    items: IconSelectItem[];
    selectedId: string;
    label: string;
    ariaLabel?: string | undefined;
    title?: string | undefined;
    disabled?: boolean | undefined;
    quiet?: boolean | undefined;
    onSelect: (id: string) => void;
}
/**
 * injectStyles writes the composer trigger's CSS once per document through
 * the shared injector (00-global/inject-style.ts).
 */
export declare function injectStyles(): void;
/**
 * IconSelectPill renders the compact trigger and hands it to the host's Menu
 * as the portal anchor, opening the list upward. Selecting a row calls
 * onSelect and closes the list.
 */
export declare function IconSelectPill(props: IconSelectPillProps): unknown;
export {};
//# sourceMappingURL=IconSelectPill.d.ts.map

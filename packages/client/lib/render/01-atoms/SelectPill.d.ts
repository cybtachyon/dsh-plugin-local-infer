/**
 * The DSH-style dropdown: the selector pill anchor plus the host's Menu
 * (the same component the Settings (General) language row opens), portaled
 * to document.body so the card's overflow never crops the list.
 *
 * The Menu list itself carries the host's own CSS, so the pill is the only
 * chrome the card adds (injectStyles). The component keeps one hook state
 * (the open flag) per field, so it is defined at module level, not inside a
 * render function.
 *
 * IconSelectPill is the composer's sibling, kept deliberately separate: a
 * 36 px filled card pill with a label-only trigger and a right-aligned list
 * versus a 28 px borderless composer trigger with a leading glyph, a label
 * that collapses at the row's narrow width, and an upward list. Only the
 * Menu prop wiring (open, onClose, select-and-close) shares lines, and
 * merging the two behind a variant prop would trade two readable shapes for
 * one conditional one.
 * @module dsh-plugin-local-infer/client/render/01-atoms/SelectPill
 */
import type { ComponentType } from 'react';
type ComponentLike = ComponentType<Record<string, unknown>>;
export interface SelectItem {
    id: string;
    label: string;
}
export interface SelectPillProps {
    Menu: ComponentLike;
    Chevron?: ComponentLike | undefined;
    label: string;
    items: SelectItem[];
    selectedId: string;
    onSelect: (id: string) => void;
    disabled?: boolean | undefined;
    id?: string | undefined;
}
/**
 * injectStyles writes the selector pill's CSS once per document through the
 * shared injector (00-global/inject-style.ts).
 */
export declare function injectStyles(): void;
/**
 * SelectPill renders the pill anchor and hands it to the host's Menu as the
 * portal anchor. Selecting an item calls onSelect and closes the list.
 */
export declare function SelectPill(props: SelectPillProps): unknown;
export {};
//# sourceMappingURL=SelectPill.d.ts.map

/**
 * The Select atom: the guarded dropdown field renderer, drawing the DSH Menu
 * pill (through SelectPill) when the host provides the primitives and the
 * native select it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native select renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Select
 */
import type { ReactNode } from 'react';
import { type SelectItem } from './SelectPill.tsx';
export interface SelectOpts {
    label: string;
    items: SelectItem[];
    value: string;
    onSelect: (id: string) => void;
    disabled?: boolean | undefined;
    id?: string | undefined;
}
export declare function renderSelect(opts: SelectOpts): ReactNode;
//# sourceMappingURL=Select.d.ts.map

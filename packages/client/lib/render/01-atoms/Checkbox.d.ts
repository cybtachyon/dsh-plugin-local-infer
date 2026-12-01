/**
 * The Checkbox atom: the guarded DSH Checkbox renderer, drawing the seed
 * Checkbox (a native input with its visible label) when the host provides the
 * primitives and the card's inline label it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the native label-and-input
 * renders on a host whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Checkbox
 */
import type { ReactNode } from 'react';
export interface CheckboxProps {
    checked: boolean;
    disabled?: boolean;
    label: string;
    onChange: (checked: boolean) => void;
}
export declare function renderCheckbox(checkboxProps: CheckboxProps): ReactNode;
//# sourceMappingURL=Checkbox.d.ts.map

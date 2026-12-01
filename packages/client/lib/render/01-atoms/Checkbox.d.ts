/**
 * The Checkbox atom: the guarded DSH Checkbox renderer, drawing the seed
 * Checkbox (a native input with its visible label) when the host provides
 * the primitives and the card's inline label it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the native label-and-input
 * renders on a host whose platform table predates the seed.
 *
 * The atom serves two reads, and the rendered difference sits with `label`:
 * a labelled checkbox (Auto Rebuild, the agent-default box, the allow-run
 * gate) takes the seed Checkbox when present; an unlabelled checkbox (the
 * field-level checkbox of a form row) always draws the bare accent-coloured
 * native box, because the seed Checkbox always paints a visible label and
 * the form row's own label element already names the field.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Checkbox
 */
import type { ReactNode } from 'react';
export interface CheckboxProps {
    checked: boolean;
    disabled?: boolean | undefined;
    label?: string | undefined;
    onChange: (checked: boolean) => void;
}
export declare function renderCheckbox(checkboxProps: CheckboxProps): ReactNode;
//# sourceMappingURL=Checkbox.d.ts.map

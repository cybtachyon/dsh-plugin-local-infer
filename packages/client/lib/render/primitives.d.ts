/**
 * The primitive-renderer migration shim: every guarded renderer now lives in
 * its own atom under ./01-atoms/, and this module re-exports them for the
 * callers that have not moved to the atoms yet. TASK-018 deletes this file
 * once no file imports it, so a new import names the atom it uses.
 *
 * Two renderers still draw their own markup here: renderHelpRow (TASK-007
 * moves it into 01-atoms/HelpRow.tsx) and renderProcessButton (no atom task
 * has claimed it yet, so it keeps the seed-guard composition it always had
 * until one does).
 * @module dsh-plugin-local-infer/client/render/primitives
 */
import type { ReactNode } from 'react';
import { type ButtonVariant } from './01-atoms/Button.tsx';
export { renderButton, type ButtonVariant } from './01-atoms/Button.tsx';
export { renderCheckbox, type CheckboxProps } from './01-atoms/Checkbox.tsx';
export { renderStateDot, type StateDotState } from './01-atoms/StateDot.tsx';
export { renderThrobber } from './01-atoms/Throbber.tsx';
export { renderProgressStrip } from './01-atoms/ProgressStrip.tsx';
export { renderTag } from './01-atoms/Tag.tsx';
export { renderTextShimmer } from './01-atoms/TextShimmer.tsx';
export { renderPill } from './01-atoms/Pill.tsx';
export { renderSelect, type SelectOpts } from './01-atoms/Select.tsx';
export declare function renderHelpRow(text: string | null | undefined): ReactNode;
export interface ProcessButtonOpts {
    busy?: boolean;
    label: string;
    busyLabel: string;
    variant?: ButtonVariant;
    onClick?: () => void;
    disabled?: boolean;
}
export declare function renderProcessButton(opts: ProcessButtonOpts): ReactNode;
//# sourceMappingURL=primitives.d.ts.map

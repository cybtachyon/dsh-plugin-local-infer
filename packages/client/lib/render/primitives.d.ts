/**
 * The primitive-renderer migration shim: every renderer now lives in its own
 * atom under ./01-atoms/ (TASK-005 and TASK-006 moved the guarded renderers,
 * TASK-007 moved the last two residents, renderHelpRow into
 * 01-atoms/HelpRow.tsx and renderProcessButton into
 * 01-atoms/ProcessButton.tsx), and this module re-exports the atoms for the
 * callers that have not moved to them yet. TASK-018 deletes this file once no
 * file imports it, so a new import names the atom it uses.
 * @module dsh-plugin-local-infer/client/render/primitives
 */
export { renderButton, type ButtonVariant } from './01-atoms/Button.tsx';
export { renderCheckbox, type CheckboxProps } from './01-atoms/Checkbox.tsx';
export { renderStateDot, type StateDotState } from './01-atoms/StateDot.tsx';
export { renderThrobber } from './01-atoms/Throbber.tsx';
export { renderProgressStrip } from './01-atoms/ProgressStrip.tsx';
export { renderTag } from './01-atoms/Tag.tsx';
export { renderTextShimmer } from './01-atoms/TextShimmer.tsx';
export { renderPill } from './01-atoms/Pill.tsx';
export { renderSelect, type SelectOpts } from './01-atoms/Select.tsx';
//# sourceMappingURL=primitives.d.ts.map

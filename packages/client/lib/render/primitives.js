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
export { renderButton } from "./01-atoms/Button.js";
export { renderCheckbox } from "./01-atoms/Checkbox.js";
export { renderStateDot } from "./01-atoms/StateDot.js";
export { renderThrobber } from "./01-atoms/Throbber.js";
export { renderProgressStrip } from "./01-atoms/ProgressStrip.js";
export { renderTag } from "./01-atoms/Tag.js";
export { renderTextShimmer } from "./01-atoms/TextShimmer.js";
export { renderPill } from "./01-atoms/Pill.js";
export { renderSelect } from "./01-atoms/Select.js";
//# sourceMappingURL=primitives.js.map

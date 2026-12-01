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
import { HELP_ROW_STYLE } from "../styles.js";
import { GHOST_BUTTON } from "./00-global/tokens.js";
import { renderButton } from "./01-atoms/Button.js";
import { renderThrobber } from "./01-atoms/Throbber.js";
import { react } from "./react.js";
export { renderButton } from "./01-atoms/Button.js";
export { renderCheckbox } from "./01-atoms/Checkbox.js";
export { renderStateDot } from "./01-atoms/StateDot.js";
export { renderThrobber } from "./01-atoms/Throbber.js";
export { renderProgressStrip } from "./01-atoms/ProgressStrip.js";
export { renderTag } from "./01-atoms/Tag.js";
export { renderTextShimmer } from "./01-atoms/TextShimmer.js";
export { renderPill } from "./01-atoms/Pill.js";
export { renderSelect } from "./01-atoms/Select.js";
// The per-field description line: it sits under the input column in the
// tertiary label the disabled reason reads, so a two-line description stays a
// quiet annotation. An empty text renders nothing.
export function renderHelpRow(text) {
    if (text === null || text === undefined || text === '') {
        return null;
    }
    return react.createElement("div", { style: HELP_ROW_STYLE }, text);
}
export function renderProcessButton(opts) {
    if (opts.busy === true) {
        return (react.createElement("button", { type: "button", disabled: true, style: { display: 'inline-flex', alignItems: 'center', gap: 4, opacity: 0.7, ...GHOST_BUTTON }, "aria-label": opts.busyLabel },
            renderThrobber(),
            react.createElement("span", null, opts.busyLabel)));
    }
    return renderButton(opts.variant, { onClick: opts.onClick, disabled: opts.disabled === true }, opts.label);
}
//# sourceMappingURL=primitives.js.map

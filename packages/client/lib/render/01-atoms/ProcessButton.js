/**
 * The ProcessButton atom: the reusable stateful process button, the
 * Disable/Throbber/Reset lifecycle every process control (Get, Launch,
 * Stop, Run, Download) shares, composed from the Button and Throbber
 * atoms.
 *
 * While the process is in flight (busy) it reads as a disabled control with
 * the spinner and the in-progress label; when it settles the caller flips
 * busy back to false and the control resets to the idle action button. A
 * host without the seed keeps the native fallback through renderButton.
 * @module dsh-plugin-local-infer/client/render/01-atoms/ProcessButton
 */
import { GHOST_BUTTON } from "../00-global/tokens.js";
import { react } from "../react.js";
import { renderButton } from "./Button.js";
import { renderThrobber } from "./Throbber.js";
/**
 * ProcessButton renders one process control: while busy, the disabled
 * throbber carrying the in-progress label; otherwise the idle action
 * button in the variant the caller names.
 */
export function ProcessButton(props) {
    if (props.busy === true) {
        return (react.createElement("button", { type: "button", disabled: true, style: { display: 'inline-flex', alignItems: 'center', gap: 4, opacity: 0.7, ...GHOST_BUTTON }, "aria-label": props.busyLabel },
            renderThrobber(),
            react.createElement("span", null, props.busyLabel)));
    }
    return renderButton(props.variant, { onClick: props.onClick, disabled: props.disabled === true }, props.label);
}
//# sourceMappingURL=ProcessButton.js.map

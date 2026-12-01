/**
 * LifecycleControl is the title-bar Launch/Stop control: it renders the
 * lifecycle spec deriveLifecycleControl derived, as a JSX element so the
 * card's hook order never varies with the phase (the invariant that keeps a
 * re-price from throwing React's hook checks).
 * @module dsh-plugin-local-infer/client/render/02-components/LifecycleControl
 */
import { GHOST_BUTTON, SUDO_STATE_LABEL_COLOR } from "../00-global/tokens.js";
import { react } from "../react.js";
import { renderButton } from "../01-atoms/Button.js";
import { ProcessButton } from "../01-atoms/ProcessButton.js";
import { renderProgressStrip } from "../01-atoms/ProgressStrip.js";
/** LifecycleControl renders one title-bar control for its lifecycle spec. */
export function LifecycleControl(props) {
    const { control, onControlClick, onCancel, cancelLabel } = props;
    if (control.kind === 'phase') {
        const throbber = (react.createElement(ProcessButton, { busy: true, label: control.label, busyLabel: control.busyLabel, variant: control.variant, onClick: () => { } }));
        return control.warn === true ? (react.createElement("span", { style: { color: SUDO_STATE_LABEL_COLOR } }, throbber)) : (throbber);
    }
    if (control.kind === 'stop') {
        return renderButton('ghost', { onClick: onControlClick }, control.label);
    }
    if (control.kind === 'logs') {
        // The red Logs control. The spread order is a known defect:
        // GHOST_BUTTON's color: 'inherit' lands after the error color, so the
        // intended error paint never wins. ProviderList's entry Logs button
        // carries the same spelling. The paint decision (and folding the
        // hand-written label-error token into TOKEN_LABEL_ERROR) stays with
        // TASK-022; today's rendered color is preserved verbatim.
        return (react.createElement("button", { type: "button", onClick: onControlClick, style: { color: 'var(--dsw-alias-label-error, #ff3b30)', ...GHOST_BUTTON }, "aria-label": control.label }, control.label));
    }
    if (control.kind === 'getting') {
        return (react.createElement(react.Fragment, null,
            react.createElement(ProcessButton, { busy: control.busy, label: control.label, busyLabel: control.busyLabel, variant: control.variant, onClick: onControlClick, disabled: control.disabled }),
            renderProgressStrip(control.progress),
            renderButton('ghost', { onClick: onCancel }, cancelLabel)));
    }
    return (react.createElement(ProcessButton, { busy: control.busy, label: control.label, busyLabel: control.busyLabel, variant: control.variant, onClick: onControlClick, disabled: control.disabled }));
}
//# sourceMappingURL=LifecycleControl.js.map

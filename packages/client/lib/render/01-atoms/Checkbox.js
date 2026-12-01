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
import { getPrimitivesModule } from "../primitives-seam.js";
import { react } from "../react.js";
// The DSH Checkbox atom (a native input with its visible label) with the
// card's inline label as the fallback.
export function renderCheckbox(checkboxProps) {
    const primitives = getPrimitivesModule();
    if (primitives && typeof primitives.Checkbox === 'function') {
        return react.createElement(primitives.Checkbox, checkboxProps);
    }
    return (react.createElement("label", { style: {
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            cursor: 'pointer',
        } },
        react.createElement("input", { type: "checkbox", checked: checkboxProps.checked, disabled: checkboxProps.disabled, onChange: (event) => checkboxProps.onChange(event.target.checked) }),
        checkboxProps.label));
}
//# sourceMappingURL=Checkbox.js.map

/**
 * The TextInput atom: the free-text input a text or picker field draws. The
 * field-token INPUT_STYLE plus the disabled opacity live here. The browser
 * has no native directory picker, so the picker path is typed too.
 * @module dsh-plugin-local-infer/client/render/01-atoms/TextInput
 */
import { DISABLED_OPACITY, INPUT_STYLE } from "../00-global/tokens.js";
import { react } from "../react.js";
/** TextInput renders one free-text input and commits every keystroke. */
export function TextInput(props) {
    const { value, id, placeholder, disabled, onChange } = props;
    return (react.createElement("input", { type: "text", id: id,
        // The disabled opacity sits on top of INPUT_STYLE (the card's dirty
        // gate greys the field out without dropping its field tokens).
        style: { ...INPUT_STYLE, ...(disabled ? { opacity: DISABLED_OPACITY } : {}) }, disabled: disabled, value: value, placeholder: placeholder ?? '', onChange: (event) => onChange(event.target.value) }));
}
//# sourceMappingURL=TextInput.js.map

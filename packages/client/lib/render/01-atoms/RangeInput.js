/**
 * The RangeInput atom: the native range strip a slider field draws beside
 * its number entry. The accent colour, the light-dark scheme, and the min
 * and step defaults live here; the range cap (the hardware-priced sliderMax
 * or the static max) is resolved by the field and handed in as `max`.
 * @module dsh-plugin-local-infer/client/render/01-atoms/RangeInput
 */
import { TOKEN_ACCENT } from "../00-global/tokens.js";
import { react } from "../react.js";
// The strip stretches the row's remaining width. The accent token paints
// the filled track and thumb, and colorScheme lets the native control pick
// its parts for the device theme (the same contract INPUT_STYLE strikes for
// the text fields).
const RANGE_INPUT_STYLE = {
    flex: 1,
    accentColor: TOKEN_ACCENT,
    colorScheme: 'light dark',
};
/** RangeInput renders one slider strip and commits the dragged number. */
export function RangeInput(props) {
    const { value, min, max, step, disabled, onChange } = props;
    const floor = min ?? 0;
    return (react.createElement("input", { type: "range", style: RANGE_INPUT_STYLE, disabled: disabled, min: floor, max: max, step: step ?? 1, value: value ?? floor, onChange: (event) => onChange(Number(event.target.value)) }));
}
//# sourceMappingURL=RangeInput.js.map

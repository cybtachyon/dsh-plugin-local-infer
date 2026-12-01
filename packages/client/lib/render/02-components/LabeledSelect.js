/**
 * LabeledSelect is the label-plus-select-plus-help form row the Engine,
 * Model, and Build mode rows repeat: the LABEL_STYLE label, the Select
 * atom's pill, and the HelpRow that shows while the help toggle is on. The
 * row shape has one home here; the caller prices the items, the selected
 * pill label (each row has its own fallback copy), and the onSelect driver,
 * so the card keeps owning the store binding.
 * @module dsh-plugin-local-infer/client/render/02-components/LabeledSelect
 */
import { LABEL_STYLE, ROW_STYLE } from "../00-global/tokens.js";
import { HelpRow } from "../01-atoms/HelpRow.js";
import { renderSelect } from "../01-atoms/Select.js";
import { react } from "../react.js";
/** LabeledSelect renders one label-plus-select-plus-help form row. */
export function LabeledSelect(props) {
    const { label, selectedLabel, items, value, onSelect, help, helpText } = props;
    return (react.createElement(react.Fragment, null,
        react.createElement("div", { style: ROW_STYLE },
            react.createElement("label", { style: LABEL_STYLE }, label),
            renderSelect({ value, label: selectedLabel, items, onSelect })),
        help ? react.createElement(HelpRow, { text: helpText }) : null));
}
//# sourceMappingURL=LabeledSelect.js.map

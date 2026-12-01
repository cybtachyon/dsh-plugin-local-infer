/**
 * The chat-template control: the preset dropdown (the shipped presets plus
 * a "Custom" entry) and the "Custom Chat template" text field that shows
 * while the preset is Custom. The single config value (the effective
 * --chat-template) is derived: a known preset value selects that preset, a
 * non-preset value selects Custom, and an empty value selects the blank
 * row. The local custom-mode flag keeps the text field open after a Custom
 * selection even while the value is still empty, so a fresh selection is
 * ready to type.
 *
 * The family split three ways (TASK-012): the absent-template hint is
 * ./ChatTemplateStatusRow.tsx and the auto-download effect is
 * ./useChatTemplateAutoDownload.ts. Everything is defined at module level,
 * not inside a render function, so React keeps one hook state per field
 * instead of remounting on every render.
 * @module dsh-plugin-local-infer/client/render/02-components/ChatTemplateField
 */
import { DISABLED_OPACITY, INPUT_STYLE, LABEL_STYLE, ROW_STYLE } from "../00-global/tokens.js";
import { renderSelect } from "../01-atoms/Select.js";
import { react } from "../react.js";
// The field's column: the preset row and the custom row stacked, shrinking
// with the card (flex 1, minWidth 0).
const FIELD_COLUMN_STYLE = {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    flex: 1,
    minWidth: 0,
};
/**
 * ChatTemplateField renders the preset select and the custom text row. The
 * preset select draws through the Select atom (the DSH Menu pill, or the
 * native select a host without the seed keeps); the custom row is a plain
 * text input the user types a local path or an HF repo reference into.
 */
export function ChatTemplateField(props) {
    const { field, control, onValue, t } = props;
    const value = field.value;
    const options = control.options ?? [];
    const isPreset = options.some((option) => String(option.value) === String(value));
    const valueIsEmpty = value === undefined || value === null || value === '';
    // The custom-mode flag starts from the value: a non-preset, non-empty
    // value is a custom template, so the text field opens ready.
    const [customMode, setCustomMode] = react.useState(!valueIsEmpty && !isPreset);
    const presetItems = [
        { id: '', label: t.modelAuto },
        ...options.map((option) => ({
            id: String(option.value),
            label: option.note ? option.label + ' · ' + option.note : option.label,
        })),
        { id: 'custom', label: t.custom },
    ];
    const presetValue = isPreset && !valueIsEmpty ? String(value) : customMode ? 'custom' : '';
    const presetLabel = presetItems.find((item) => item.id === presetValue)?.label ?? t.modelAuto;
    const customValue = valueIsEmpty ? '' : String(value);
    // The label association: each row's label carries its control's element id
    // through htmlFor, so a screen reader names the control from the label.
    // The ids are stable per field key, so a re-render keeps the association.
    const selectId = 'dsh-li-' + field.key;
    const customId = 'dsh-li-' + field.key + '-custom';
    const presetSelect = renderSelect({
        value: presetValue,
        label: presetLabel,
        items: presetItems,
        id: selectId,
        onSelect: (id) => {
            if (id === 'custom') {
                // Switch to custom mode: keep the current custom value if it is
                // one, else start empty. The text field opens ready to type.
                setCustomMode(true);
                if (valueIsEmpty || isPreset) {
                    onValue(field.key, '');
                }
            }
            else if (id === '') {
                setCustomMode(false);
                onValue(field.key, undefined);
            }
            else {
                setCustomMode(false);
                onValue(field.key, id);
            }
        },
        ...(field.disabled ? { disabled: true } : {}),
    });
    return (react.createElement("div", { style: FIELD_COLUMN_STYLE },
        react.createElement("div", { style: ROW_STYLE },
            react.createElement("label", { style: LABEL_STYLE, htmlFor: selectId }, t.chatTemplatePreset),
            presetSelect),
        customMode ? (react.createElement("div", { style: ROW_STYLE },
            react.createElement("label", { style: LABEL_STYLE, htmlFor: customId }, t.customChatTemplate),
            react.createElement("input", { style: { ...INPUT_STYLE, ...(field.disabled ? { opacity: DISABLED_OPACITY } : {}) }, id: customId, type: "text", value: customValue, placeholder: "local path or HF repo reference", disabled: field.disabled, onChange: (event) => onValue(field.key, event.target.value) }))) : null));
}
//# sourceMappingURL=ChatTemplateField.js.map

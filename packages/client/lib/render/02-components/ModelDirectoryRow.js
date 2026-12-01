/**
 * ModelDirectoryRow is the Model directory form row: the label, the
 * TextInput bound to the draft's modelDirectory override, and the help row.
 * An empty field means the derived default: the placeholder shows the
 * resolved directory the summary derives per read, so the effective path
 * stays visible without being stored as an override. The card keeps the
 * directory driver (the first-default model auto-fill).
 * @module dsh-plugin-local-infer/client/render/02-components/ModelDirectoryRow
 */
import { LABEL_STYLE, ROW_STYLE } from "../00-global/tokens.js";
import { HelpRow } from "../01-atoms/HelpRow.js";
import { TextInput } from "../01-atoms/TextInput.js";
import { react } from "../react.js";
/** ModelDirectoryRow renders the model-directory input row. */
export function ModelDirectoryRow(props) {
    const { value, modelDirectory, onDirectory, help, t } = props;
    return (react.createElement("div", null,
        react.createElement("div", { style: ROW_STYLE },
            react.createElement("label", { style: LABEL_STYLE }, t.modelDirectory),
            react.createElement(TextInput, { value: value,
                // An empty field means the derived default: the placeholder shows
                // the resolved directory (the override, the hf download snapshot,
                // or the hub cache root) the summary derives per read, so the
                // effective path stays visible without being stored as an
                // override.
                placeholder: typeof modelDirectory === 'string' && modelDirectory !== ''
                    ? modelDirectory
                    : t.dirPlaceholder, onChange: onDirectory })),
        help ? react.createElement(HelpRow, { text: t.modelDirHelp }) : null));
}
//# sourceMappingURL=ModelDirectoryRow.js.map

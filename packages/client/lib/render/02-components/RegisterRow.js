/**
 * RegisterRow is the register block under the form: the Register button (the
 * dirty gate keeps it disabled until Save, the help row explains the gate),
 * the agent-default checkbox, and the Unregister button while the model is
 * registered; the register cell's detail line closes the block.
 * @module dsh-plugin-local-infer/client/render/02-components/RegisterRow
 */
import { react } from "../react.js";
import { renderButton } from "../01-atoms/Button.js";
import { renderCheckbox } from "../01-atoms/Checkbox.js";
import { HelpRow } from "../01-atoms/HelpRow.js";
import { StatusNote } from "./StatusNote.js";
// The register row: the three controls in a line, 8 px under the block
// above.
const REGISTER_ROW_STYLE = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
};
/** RegisterRow renders the register, agent-default, and unregister row. */
export function RegisterRow(props) {
    const { registerCell, unregisterCell, dirty, help, agentDefault, registered, onRegister, onUnregister, onAgentDefaultChange, t, } = props;
    return (react.createElement(react.Fragment, null,
        react.createElement("div", { style: REGISTER_ROW_STYLE },
            renderButton('ghost', {
                onClick: onRegister,
                disabled: registerCell.status === 'pending' || dirty,
            }, t.register),
            renderCheckbox({
                checked: agentDefault,
                onChange: onAgentDefaultChange,
                label: t.registerDefault,
            }),
            registered === true
                ? renderButton('ghost', {
                    onClick: onUnregister,
                    disabled: unregisterCell.status === 'pending',
                }, t.unregister)
                : null),
        dirty && help ? react.createElement(HelpRow, { text: t.registerNeedsSave }) : null,
        registerCell.status !== 'idle' && registerCell.detail !== '' ? (react.createElement(StatusNote, { text: registerCell.status === 'ok'
                ? registerCell.detail
                : t.registerFailed +
                    (registerCell.detail !== 'timeout' ? ': ' + registerCell.detail : '') })) : null));
}
//# sourceMappingURL=RegisterRow.js.map

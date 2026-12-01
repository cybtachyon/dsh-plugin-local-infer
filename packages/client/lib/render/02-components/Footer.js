/**
 * Footer is the card's Save row: the Discard and Save buttons, right
 * aligned under the card body. Save labels itself Saving while the save cell
 * is pending; Discard rolls the draft back to the stored values. The card
 * owns both drivers and hands them as callbacks.
 * @module dsh-plugin-local-infer/client/render/02-components/Footer
 */
import { react } from "../react.js";
import { renderButton } from "../01-atoms/Button.js";
export const FOOTER_STYLE = {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
};
/** Footer renders the Discard and Save row at the card's bottom. */
export function Footer(props) {
    const { savePending, onSave, onDiscard, t } = props;
    return (react.createElement("div", { style: FOOTER_STYLE },
        renderButton('ghost', {
            onClick: onDiscard,
        }, t.discard),
        renderButton('primary', {
            onClick: onSave,
            disabled: savePending,
        }, savePending ? t.saving : t.save)));
}
//# sourceMappingURL=Footer.js.map

/**
 * ModelStatusRow is the absent-model status block under the model rows:
 * with the hf CLI detected it names the download command beside the
 * Download button (the store's download cell drives the busy read); without
 * the CLI it shows the install link. A present model, or a model the status
 * read model never named, renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/ModelStatusRow
 */
import { COMMAND_ROW_STYLE, COMMAND_TEXT_STYLE, TOKEN_ACCENT } from "../00-global/tokens.js";
import { ProcessButton } from "../01-atoms/ProcessButton.js";
import { react } from "../react.js";
// The no-CLI line: the copy plus install link (an element, not the
// StatusNote's plain text), 4 px under the field.
const NOTE_LINE_STYLE = { fontSize: 12, marginTop: 4 };
// The install link.
const LINK_STYLE = { color: TOKEN_ACCENT };
/** ModelStatusRow renders the absent-model command-plus-download row. */
export function ModelStatusRow(props) {
    const { status, cell, onDownload, t } = props;
    if (status === null || status === undefined || status.present) {
        return null;
    }
    if (status.hfCli) {
        return (react.createElement("div", { style: COMMAND_ROW_STYLE },
            react.createElement("span", { style: COMMAND_TEXT_STYLE }, t.hfCliDetected + ' ' + status.downloadCommand),
            react.createElement(ProcessButton, { busy: cell.status === 'pending', label: t.download, busyLabel: t.downloading, variant: "ghost", onClick: onDownload })));
    }
    return (react.createElement("div", { style: NOTE_LINE_STYLE },
        t.noHfCli + ' ',
        react.createElement("a", { href: status.url, target: "_blank", rel: "noreferrer", style: LINK_STYLE }, status.url)));
}
//# sourceMappingURL=ModelStatusRow.js.map

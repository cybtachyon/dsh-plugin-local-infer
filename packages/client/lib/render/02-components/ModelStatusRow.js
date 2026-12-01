/**
 * ModelStatusRow is the absent-model status block under the model rows:
 * with the hf CLI detected it names the download command beside the
 * Download button (the store's download cell drives the busy read); without
 * the CLI it shows the install link. A present model, or a model the status
 * read model never named, renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/ModelStatusRow
 */
import { ProcessButton } from "../01-atoms/ProcessButton.js";
import { react } from "../react.js";
// The command row: the command text beside the Download button, 4 px under
// the field it annotates.
const STATUS_ROW_STYLE = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
};
// The command text: the breakable mono line. It hand-writes the
// --dsw-alias-font-mono token instead of reading TOKEN_FONT_MONO; TASK-022
// owns the font-mono reconciliations, and the value renders as it always
// has.
const COMMAND_TEXT_STYLE = {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    wordBreak: 'break-all',
    fontFamily: 'var(--dsw-alias-font-mono, ui-monospace, monospace)',
};
// The no-CLI line: the copy beside the install link, 4 px under the field.
const NOTE_LINE_STYLE = { fontSize: 12, marginTop: 4 };
// The install link. Its color hand-writes the --dsw-alias-accent token
// (the spelling the card's inline draw carried); TASK-022 owns the raw
// accent vocabulary site, and the value renders as it always has.
const LINK_STYLE = { color: 'var(--dsw-alias-accent, #0a84ff)' };
/** ModelStatusRow renders the absent-model command-plus-download row. */
export function ModelStatusRow(props) {
    const { status, cell, onDownload, t } = props;
    if (status === null || status === undefined || status.present) {
        return null;
    }
    if (status.hfCli) {
        return (react.createElement("div", { style: STATUS_ROW_STYLE },
            react.createElement("span", { style: COMMAND_TEXT_STYLE }, t.hfCliDetected + ' ' + status.downloadCommand),
            react.createElement(ProcessButton, { busy: cell.status === 'pending', label: t.download, busyLabel: t.downloading, variant: "ghost", onClick: onDownload })));
    }
    return (react.createElement("div", { style: NOTE_LINE_STYLE },
        t.noHfCli + ' ',
        react.createElement("a", { href: status.url, target: "_blank", rel: "noreferrer", style: LINK_STYLE }, status.url)));
}
//# sourceMappingURL=ModelStatusRow.js.map

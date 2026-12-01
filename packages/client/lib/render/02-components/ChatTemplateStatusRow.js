/**
 * The chat-template status row: the absent-template hint that shows while
 * the selected template is missing from the model directory. With the hf
 * CLI detected it names the download command and offers the Download
 * button (the useChatTemplateAutoDownload effect fires that download
 * first); without the CLI it shows the command as copyable text, the same
 * command the System dependencies box carries. A present template renders
 * nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/ChatTemplateStatusRow
 */
import { ProcessButton } from "../01-atoms/ProcessButton.js";
import { react } from "../react.js";
// The hint row: the command text beside the Download button, 4 px under the
// field it annotates.
const STATUS_ROW_STYLE = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
};
// The command text: the breakable mono line, the same command the deps
// install block prints. The mono read hand-writes the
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
// The note line beneath the row: the download ack or failure text.
const NOTE_STYLE = { fontSize: 12 };
/**
 * ChatTemplateStatusRow renders the absent-template hint. It shows while
 * the selected template is missing from the model directory: with the hf
 * CLI detected it names the download command and offers the Download
 * button (the auto-download effect fires it first); without the CLI it
 * shows the command as copyable text, the same command the System
 * dependencies box carries. A present template renders nothing.
 */
export function ChatTemplateStatusRow(props) {
    const { status, cell, onDownload, t } = props;
    if (status.present) {
        return null;
    }
    const busy = cell.status === 'pending';
    // The cell detail stays neutral (the route's error, or the timeout
    // marker); the note maps it to the localized copy here.
    const note = cell.status === 'ok'
        ? t.templateDownloaded
        : cell.status === 'error'
            ? t.templateDownloadFailed + (cell.detail !== '' ? ': ' + cell.detail : '')
            : '';
    return (react.createElement("div", null,
        react.createElement("div", { style: STATUS_ROW_STYLE },
            react.createElement("span", { style: COMMAND_TEXT_STYLE }, (status.hfCli ? t.hfCliDetected : t.noHfCli) + ' ' + status.downloadCommand),
            status.hfCli ? (react.createElement(ProcessButton, { busy: busy, label: t.templateDownload, busyLabel: t.templateDownloading, variant: "ghost", onClick: onDownload })) : null),
        note !== '' ? react.createElement("div", { style: NOTE_STYLE }, note) : null));
}
//# sourceMappingURL=ChatTemplateStatusRow.js.map

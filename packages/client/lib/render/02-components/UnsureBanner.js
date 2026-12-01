/**
 * UnsureBanner is the card-top warning the summary shows when no provider is
 * confirmed running but one reads as unsure: the message plus the read-only
 * kill commands for the engine processes the detector saw holding VRAM. No
 * banner data, no render.
 * @module dsh-plugin-local-infer/client/render/02-components/UnsureBanner
 */
import { react } from "../react.js";
// The banner box: a secondary surface under the card's own fill. Its
// stroke fallback (rgba(0,0,0,0.08)) is this site's own spelling; TASK-022
// owns any reconciliation, and the value renders as it always has.
const UNSURE_BANNER_STYLE = {
    marginBottom: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'var(--dsw-alias-surface-secondary, rgba(0,0,0,0.04))',
    border: '1px solid var(--dsw-alias-stroke-secondary, rgba(0,0,0,0.08))',
};
// The message line: the wrapped sentence. It hand-writes the
// --dsw-alias-label-primary token with the rgba(0,0,0,0.8) fallback;
// TASK-022 owns the 0.8-versus-0.85 label-primary reconciliation, and the
// value renders as it always has.
const MESSAGE_STYLE = {
    fontSize: 12,
    lineHeight: 1.5,
    color: 'var(--dsw-alias-label-primary, rgba(0,0,0,0.8))',
    whiteSpace: 'pre-line',
};
// The kill-commands box: the read-only mono text area, vertically
// resizable. It hand-writes the --dsw-alias-font-mono token with the bare
// monospace fallback; TASK-022 owns the font-mono reconciliation, and the
// value renders as it always has.
const KILL_COMMANDS_STYLE = {
    marginTop: 8,
    width: '100%',
    minHeight: 48,
    fontSize: 11,
    fontFamily: 'var(--dsw-alias-font-mono, monospace)',
    colorScheme: 'light dark',
    resize: 'vertical',
};
/** UnsureBanner renders the message-plus-kill-commands banner. */
export function UnsureBanner(props) {
    const { banner } = props;
    if (banner === null || banner === undefined) {
        return null;
    }
    return (react.createElement("div", { style: UNSURE_BANNER_STYLE },
        react.createElement("div", { style: MESSAGE_STYLE }, banner.message),
        banner.killCommands.length > 0 ? (react.createElement("textarea", { readOnly: true, value: banner.killCommands.join('\n'), style: KILL_COMMANDS_STYLE })) : null));
}
//# sourceMappingURL=UnsureBanner.js.map

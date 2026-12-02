/**
 * UnsureBanner is the card-top warning the summary shows when no provider is
 * confirmed running but one reads as unsure: the message plus the read-only
 * kill commands for the engine processes the detector saw holding VRAM. No
 * banner data, no render.
 * @module dsh-plugin-local-infer/client/render/02-components/UnsureBanner
 */
import { TOKEN_FONT_MONO, TOKEN_LABEL_PRIMARY } from "../00-global/tokens.js";
import { react } from "../react.js";
// The banner box: a secondary surface under the card's own fill. The
// surface-secondary and stroke-secondary reads are the vocabulary's only
// ones (this banner alone paints the box): no tokens.ts members are
// warranted for single-site tokens.
const UNSURE_BANNER_STYLE = {
    marginBottom: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'var(--dsw-alias-surface-secondary, rgba(0,0,0,0.04))',
    border: '1px solid var(--dsw-alias-stroke-secondary, rgba(0,0,0,0.08))',
};
// The message line: the wrapped sentence. TASK-022 settled the
// 0.8-versus-0.85 label-primary pair on TOKEN_LABEL_PRIMARY's fallback;
// the banner body is card-top lead text, the same role the card frame
// colors with the constant.
const MESSAGE_STYLE = {
    fontSize: 12,
    lineHeight: 1.5,
    color: TOKEN_LABEL_PRIMARY,
    whiteSpace: 'pre-line',
};
// The kill-commands box: the read-only mono text area, vertically
// resizable. TASK-022 folded its hand-spelled font-mono read (the bare
// monospace fallback) into TOKEN_FONT_MONO, the family the install block
// and the command rows already read.
const KILL_COMMANDS_STYLE = {
    marginTop: 8,
    width: '100%',
    minHeight: 48,
    fontSize: 11,
    fontFamily: TOKEN_FONT_MONO,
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

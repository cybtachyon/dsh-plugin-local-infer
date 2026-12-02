/**
 * StatusNote is the one-line fontSize: 12 detail line the download, launch,
 * stop, and register blocks repeat under their action rows: the store
 * cell's ack or failure text. The caller gates on its cell and builds the
 * copy (each block names its own labels), so this component owns only the
 * line shape. An optional tone paints the line with a label token (the
 * Orchestrator card's save note reads its error and saved states in the
 * error and secondary labels; store-cell lines keep the card's label).
 * @module dsh-plugin-local-infer/client/render/02-components/StatusNote
 */
import { TOKEN_LABEL_ERROR, TOKEN_LABEL_SECONDARY } from "../00-global/tokens.js";
import { react } from "../react.js";
// The detail line under an action row.
const NOTE_LINE_STYLE = { fontSize: 12 };
// The tone paints: the named label tokens a caller's line can read in.
const NOTE_TONE_COLORS = {
    error: TOKEN_LABEL_ERROR,
    secondary: TOKEN_LABEL_SECONDARY,
};
/** StatusNote renders one 12px status detail line, in a tone when given. */
export function StatusNote(props) {
    const style = props.tone === undefined
        ? NOTE_LINE_STYLE
        : { ...NOTE_LINE_STYLE, color: NOTE_TONE_COLORS[props.tone] };
    return react.createElement("div", { style: style }, props.text);
}
//# sourceMappingURL=StatusNote.js.map

/**
 * StatusNote is the one-line fontSize: 12 detail line the download, launch,
 * stop, and register blocks repeat under their action rows: the store
 * cell's ack or failure text. The caller gates on its cell and builds the
 * copy (each block names its own labels), so this component owns only the
 * line shape.
 * @module dsh-plugin-local-infer/client/render/02-components/StatusNote
 */
import { react } from "../react.js";
// The detail line under an action row.
const NOTE_LINE_STYLE = { fontSize: 12 };
/** StatusNote renders one 12px status detail line. */
export function StatusNote(props) {
    return react.createElement("div", { style: NOTE_LINE_STYLE }, props.text);
}
//# sourceMappingURL=StatusNote.js.map

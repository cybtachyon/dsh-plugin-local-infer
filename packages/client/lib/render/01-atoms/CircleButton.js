/**
 * The CircleButton atom: the circular header button the card's title row
 * draws, the "?" help toggle and the refresh action. The active read is the
 * accent fill; the inactive read is the muted outline.
 * @module dsh-plugin-local-infer/client/render/01-atoms/CircleButton
 */
import { TOKEN_ACCENT, TOKEN_LABEL_SECONDARY, TOKEN_STROKE } from "../00-global/tokens.js";
import { react } from "../react.js";
// The circular header buttons: the "?" help toggle and the refresh
// action. The active state reads as the accent fill; the inactive state
// as the muted outline. The help preference persists through the save
// route, so it survives a reload.
export function HELP_BUTTON_STYLE(active) {
    return {
        width: 20,
        height: 20,
        flex: 'none',
        borderRadius: '50%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0,
        fontSize: 12,
        lineHeight: 1,
        cursor: 'pointer',
        border: '1px solid ' + (active ? TOKEN_ACCENT : TOKEN_STROKE),
        background: active ? TOKEN_ACCENT : 'transparent',
        color: active ? '#fff' : TOKEN_LABEL_SECONDARY,
    };
}
/** CircleButton renders one 20px round header button carrying its glyph. */
export function CircleButton(props) {
    const { active, title, ariaLabel, pressed, onClick } = props;
    return (react.createElement("button", { type: "button", style: HELP_BUTTON_STYLE(active), title: title, "aria-label": ariaLabel ?? title, ...(pressed !== undefined ? { 'aria-pressed': pressed } : {}), onClick: onClick }, props.children));
}
//# sourceMappingURL=CircleButton.js.map

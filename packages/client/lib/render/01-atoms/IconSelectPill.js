/**
 * The icon-leading selector: the composer-shaped trigger (leading glyph +
 * label + chevron, borderless and 28 px tall) plus the host's Menu opening
 * upward, the same composition the host's own permission control seats in the
 * composer tool row.
 *
 * SelectPill keeps the card's 36 px filled pill; this atom serves the compact
 * composer seat, where the trigger sits bare in a host row and collapses its
 * label at that row's narrow width (the deliberate split is recorded on
 * SelectPill's header). The Menu list carries the host's own CSS, so the
 * trigger is the only chrome this atom adds (injectStyles). One hook state
 * (the open flag) per control, so the component sits at module level.
 * @module dsh-plugin-local-infer/client/render/01-atoms/IconSelectPill
 */
import { injectStyleElement } from "../00-global/inject-style.js";
import { TOKEN_BG_HOVER, TOKEN_FOCUS_RING_COLOR, TOKEN_FOCUS_RING_WIDTH, TOKEN_LABEL_CAPTION, TOKEN_LABEL_DIMMED, TOKEN_LABEL_SECONDARY, TOKEN_RADIUS_SM, } from "../00-global/tokens.js";
import { react } from "../react.js";
const STYLE_ELEMENT_ID = 'dsh-local-infer-icon-select-styles';
const TRIGGER_CLASS = 'dsh-li-icon-select-trigger';
const ICON_CLASS = 'dsh-li-icon-select-icon';
const LABEL_CLASS = 'dsh-li-icon-select-label';
const QUIET_CLASS = 'dsh-li-icon-select-quiet';
const CHEVRON_CLASS = 'dsh-li-icon-select-chevron';
const CHEVRON_OPEN_CLASS = 'dsh-li-icon-select-chevron-open';
// The narrow-row collapse threshold. The composer row is the container, not
// an ancestor this atom owns: the host's InputBar .row declares
// container-type: inline-size and the permission control queries this same
// width, so one shared threshold collapses the two triggers together.
const COLLAPSE_MAX_WIDTH = '460px';
// The glyph box the host's icon artwork is drawn into: the permission
// trigger's own icon size, so a plugin entry's glyph matches its neighbor.
const GLYPH_SIZE = '14px';
// The trigger's geometry mirrors the host permission control (the 28 px
// borderless row of glyph + label + chevron), composed from the shared token
// constants so each token name is spelled once repo-wide.
const TRIGGER_CSS = [
    '.dsh-li-icon-select-trigger{display:inline-flex;align-items:center;gap:4px;height:28px;' +
        'padding:0 4px 0 8px;border:none;outline:none;background:transparent;cursor:pointer;' +
        'min-width:0;max-width:220px;border-radius:' +
        TOKEN_RADIUS_SM +
        ';color:' +
        TOKEN_LABEL_SECONDARY +
        ';font:inherit;font-size:13px;font-weight:500;line-height:20px}',
    '.dsh-li-icon-select-trigger:hover:not(:disabled){background:' + TOKEN_BG_HOVER + '}',
    // The host trigger carries the ring as a box-shadow (the row already owns
    // the outline slot), the same chain as the primitives' focus ring.
    '.dsh-li-icon-select-trigger:focus-visible{box-shadow:0 0 0 ' +
        TOKEN_FOCUS_RING_WIDTH +
        ' ' +
        TOKEN_FOCUS_RING_COLOR +
        '}',
    '.dsh-li-icon-select-trigger:disabled{cursor:default}',
    '.dsh-li-icon-select-quiet{color:' + TOKEN_LABEL_DIMMED + '}',
    '.' + ICON_CLASS + '{flex:none;display:inline-flex}',
    '.' + ICON_CLASS + ' svg{width:' + GLYPH_SIZE + ';height:' + GLYPH_SIZE + '}',
    // The ellipsis guard: a long option label truncates instead of pushing
    // the chevron out of the composer row.
    '.' + LABEL_CLASS + '{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    // The caret tone is the host's own: the PermissionSelect paints its
    // chevron with the caption token, and this trigger sits beside it.
    '.dsh-li-icon-select-chevron{flex:none;display:inline-flex;color:' +
        TOKEN_LABEL_CAPTION +
        ';transition:transform .12s}',
    '.' + CHEVRON_OPEN_CLASS + '{transform:rotate(180deg)}',
    // :has() is the guard that keeps the label: with no glyph rendered (a host
    // seed without the icon) the trigger has no icon child to test, so the
    // label stays and the control keeps its text.
    '@container (width<=' +
        COLLAPSE_MAX_WIDTH +
        '){.' +
        TRIGGER_CLASS +
        ':has(.' +
        ICON_CLASS +
        ') .' +
        LABEL_CLASS +
        '{display:none}}',
].join('\n');
/**
 * injectStyles writes the composer trigger's CSS once per document through
 * the shared injector (00-global/inject-style.ts).
 */
export function injectStyles() {
    injectStyleElement(STYLE_ELEMENT_ID, TRIGGER_CSS);
}
/**
 * IconSelectPill renders the compact trigger and hands it to the host's Menu
 * as the portal anchor, opening the list upward. Selecting a row calls
 * onSelect and closes the list.
 */
export function IconSelectPill(props) {
    // The atom owns its style injection: the composer layouts compose it
    // directly (no guarded wrapper sits between), and the injection is
    // once-per-document, so a render here is idempotent.
    injectStyles();
    const [open, setOpen] = react.useState(false);
    const trigger = (react.createElement("button", { type: "button", className: TRIGGER_CLASS + (props.quiet ? ' ' + QUIET_CLASS : ''), "aria-label": props.ariaLabel, title: props.title, disabled: props.disabled, "aria-haspopup": "menu", "aria-expanded": open, onClick: () => {
            if (!props.disabled) {
                setOpen(!open);
            }
        } },
        props.Glyph ? (react.createElement("span", { className: ICON_CLASS, "aria-hidden": "true" },
            react.createElement(props.Glyph, null))) : null,
        react.createElement("span", { className: LABEL_CLASS }, props.label),
        props.Chevron ? (react.createElement("span", { className: CHEVRON_CLASS + (open ? ' ' + CHEVRON_OPEN_CLASS : ''), "aria-hidden": "true" },
            react.createElement(props.Chevron, null))) : null));
    return (react.createElement(props.Menu, { open: open, onClose: () => {
            setOpen(false);
        }, items: props.items.map((item) => ({
            id: item.id,
            label: item.label,
            // A row carries its own glyph only when one was supplied: the Menu
            // reads `icon` as a ReactNode, so an absent glyph must stay absent
            // rather than become a null icon slot.
            ...(item.Glyph !== undefined ? { icon: react.createElement(item.Glyph, null) } : {}),
        })), selectedId: props.selectedId, onSelect: (id) => {
            props.onSelect(id);
            setOpen(false);
        }, side: "top", portal: true, anchor: trigger }));
}
//# sourceMappingURL=IconSelectPill.js.map

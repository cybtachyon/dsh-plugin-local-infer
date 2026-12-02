/**
 * The DSH-style dropdown: the selector pill anchor plus the host's Menu
 * (the same component the Settings (General) language row opens), portaled
 * to document.body so the card's overflow never crops the list.
 *
 * The Menu list itself carries the host's own CSS, so the pill is the only
 * chrome the card adds (injectStyles). The component keeps one hook state
 * (the open flag) per field, so it is defined at module level, not inside a
 * render function.
 * @module dsh-plugin-local-infer/client/render/01-atoms/SelectPill
 */
import { DISABLED_OPACITY, TOKEN_BG_TERTIARY, TOKEN_LABEL_PRIMARY, TOKEN_LABEL_TERTIARY, TOKEN_RADIUS_MD, } from "../00-global/tokens.js";
import { react } from "../react.js";
const STYLE_ELEMENT_ID = 'dsh-local-infer-styles';
/**
 * injectStyles writes the selector pill's CSS once per document. A host
 * without a document (a test) skips the injection, and a second call finds
 * the existing element and returns.
 */
export function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ELEMENT_ID)) {
        return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ELEMENT_ID;
    // The injected CSS is composed from the shared token constants so each
    // token string is named once repo-wide (the whitespace they carry is
    // inert in CSS). The literals left inline are single-site host tokens:
    // the bg-module-platform pill fill, the interactive-bg-hover state, and
    // the focus-ring pair (nested on state-business-primary). No tokens.ts
    // members are warranted for reads this atom alone makes.
    style.textContent = [
        '.dsh-li-selector{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border:none;border-radius:' +
            TOKEN_RADIUS_MD +
            ';background:var(--dsw-alias-bg-module-platform,' +
            TOKEN_BG_TERTIARY +
            ');font:inherit;font-size:14px;line-height:22px;color:' +
            TOKEN_LABEL_PRIMARY +
            ';cursor:pointer}',
        '.dsh-li-selector:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,0.16))}',
        '.dsh-li-selector:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#0a84ff));outline-offset:2px}',
        '.dsh-li-selector:disabled{opacity:' + DISABLED_OPACITY + ';cursor:default}',
        '.dsh-li-selector-chevron{flex:none;color:' + TOKEN_LABEL_TERTIARY + '}',
    ].join('\n');
    document.head.appendChild(style);
}
/**
 * SelectPill renders the pill anchor and hands it to the host's Menu as the
 * portal anchor. Selecting an item calls onSelect and closes the list.
 */
export function SelectPill(props) {
    const [open, setOpen] = react.useState(false);
    const pill = (react.createElement("button", { type: "button", className: "dsh-li-selector", disabled: props.disabled, "aria-haspopup": "menu", "aria-expanded": open, ...(props.id !== undefined ? { id: props.id } : {}), onClick: () => {
            if (!props.disabled) {
                setOpen(!open);
            }
        } },
        props.label,
        props.Chevron ? react.createElement(props.Chevron, { className: "dsh-li-selector-chevron" }) : null));
    return (react.createElement(props.Menu, { open: open, onClose: () => {
            setOpen(false);
        }, items: props.items, selectedId: props.selectedId, onSelect: (id) => {
            props.onSelect(id);
            setOpen(false);
        }, align: "end", portal: true, anchor: pill }));
}
//# sourceMappingURL=SelectPill.js.map

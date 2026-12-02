/**
 * The style-element injector: the once-per-document CSS injection the two
 * CSS-owning selector atoms (SelectPill, IconSelectPill) share. Each atom
 * still owns its style element's id and its rule text; only the mechanics
 * (the no-document skip, the already-injected skip, the element write) live
 * here, spelled once.
 * @module dsh-plugin-local-infer/client/render/00-global/inject-style
 */
/**
 * injectStyleElement writes one style element into the document head once. A
 * host without a document (a test) skips the injection, and a second call
 * finds the existing element and returns.
 */
export function injectStyleElement(id, css) {
    if (typeof document === 'undefined' || document.getElementById(id)) {
        return;
    }
    const style = document.createElement('style');
    style.id = id;
    style.textContent = css;
    document.head.appendChild(style);
}
//# sourceMappingURL=inject-style.js.map

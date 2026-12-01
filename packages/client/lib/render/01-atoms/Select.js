/**
 * The Select atom: the guarded dropdown field renderer, drawing the DSH Menu
 * pill (through SelectPill) when the host provides the primitives and the
 * native select it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native select renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Select
 */
import { INPUT_STYLE } from "../00-global/tokens.js";
import { getPrimitivesComponent } from "../primitives-seam.js";
import { react } from "../react.js";
import { injectStyles, SelectPill } from "./SelectPill.js";
export function renderSelect(opts) {
    const seed = getPrimitivesComponent('Menu');
    if (seed !== null) {
        injectStyles();
        return react.createElement(SelectPill, {
            Menu: seed,
            Chevron: getPrimitivesComponent('IconChevronDownOutlineRegular') ?? undefined,
            label: opts.label,
            items: opts.items,
            selectedId: opts.value,
            onSelect: opts.onSelect,
            disabled: opts.disabled === true,
            id: opts.id,
        });
    }
    // The disabled native select reads through the browser's own disabled
    // styling. The card-era code also carried a top-level opacity prop here:
    // React drew it as an `opacity` HTML attribute, which CSS ignores (opacity
    // is not a content attribute), so it is not carried over.
    return react.createElement('select', {
        style: INPUT_STYLE,
        value: opts.value,
        disabled: opts.disabled === true,
        onChange: (event) => opts.onSelect(event.target.value),
        ...(opts.id !== undefined ? { id: opts.id } : {}),
    }, ...opts.items.map((item) => react.createElement('option', { key: item.id, value: item.id }, item.label)));
}
//# sourceMappingURL=Select.js.map

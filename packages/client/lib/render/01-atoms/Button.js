/**
 * The Button atom: the guarded DSH Button renderer, drawing the seed Button
 * when the host provides the primitives and the card's inline button it
 * replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the ref stays null and the
 * native button renders on a host whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Button
 */
import { GHOST_BUTTON, PRIMARY_BUTTON } from "../00-global/tokens.js";
import { getPrimitivesModule } from "../primitives-seam.js";
import { react } from "../react.js";
// The DSH Button atom (the --dsw-alias-button-* token families) with the
// card's inline button as the fallback a host without the seed keeps.
export function renderButton(variant, buttonProps, children) {
    const primitives = getPrimitivesModule();
    if (primitives && typeof primitives.Button === 'function') {
        return react.createElement(primitives.Button, { variant, size: 'sm', type: 'button', ...buttonProps }, children);
    }
    return react.createElement('button', { type: 'button', style: variant === 'primary' ? PRIMARY_BUTTON : GHOST_BUTTON, ...buttonProps }, children);
}
//# sourceMappingURL=Button.js.map

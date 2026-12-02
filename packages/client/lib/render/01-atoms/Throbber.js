/**
 * The Throbber atom: the guarded loading-indicator renderer, drawing the seed
 * StateDot ongoing spinner when the host provides the primitives and a CSS
 * border-spin otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error. The fallback's `animation:` string
 * resolves the dsh-local-infer-spin keyframe that the global Keyframes element
 * (../00-global/keyframes.ts) injects.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Throbber
 */
import { TOKEN_LABEL_PRIMARY } from "../00-global/tokens.js";
import { getPrimitivesComponent } from "../primitives-seam.js";
import { react } from "../react.js";
// The DSH loading indicator the per-entry Launch button shows while a launch
// is in flight: the StateDot ongoing spinner (the primitives' shared loader)
// with a CSS border-spin as the fallback a host without the seed keeps.
export function renderThrobber() {
    const seed = getPrimitivesComponent('StateDot');
    if (seed !== null) {
        return react.createElement(seed, { state: 'ongoing', size: 12 });
    }
    return (react.createElement("span", { style: {
            display: 'inline-block',
            width: 12,
            height: 12,
            border: '2px solid rgba(127,127,127,0.3)',
            // TASK-022 settled the #1d1d1f near-miss onto the shared
            // TOKEN_LABEL_PRIMARY read (the ring is the card's lead ink).
            borderTopColor: TOKEN_LABEL_PRIMARY,
            borderRadius: '50%',
            animation: 'dsh-local-infer-spin 0.8s linear infinite',
        }, "aria-hidden": "true" }));
}
//# sourceMappingURL=Throbber.js.map

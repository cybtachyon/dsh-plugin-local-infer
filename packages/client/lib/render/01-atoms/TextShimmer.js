/**
 * The TextShimmer atom: the guarded DSH TextShimmer renderer, drawing the seed
 * TextShimmer (a label with a sweeping highlight) when the host provides the
 * primitives and the card's CSS shimmer span otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native span renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/TextShimmer
 */
import { TOKEN_LABEL_PRIMARY, TOKEN_LABEL_TERTIARY } from "../00-global/tokens.js";
import { getPrimitivesComponent } from "../primitives-seam.js";
import { react } from "../react.js";
// The native TextShimmer fallback: a background-clip text gradient that
// sweeps across the label, the running step chip's live read. The keyframe
// (dsh-local-infer-shimmer) is injected by the global Keyframes element
// (../00-global/keyframes.ts). The gradient peaks on the label-primary
// ink; TASK-022 settled its #1d1d1f near-miss onto the shared
// TOKEN_LABEL_PRIMARY read.
const SHIMMER_TEXT_STYLE = {
    display: 'inline-block',
    background: 'linear-gradient(90deg, ' +
        TOKEN_LABEL_TERTIARY +
        ' 30%, ' +
        TOKEN_LABEL_PRIMARY +
        ' 50%, ' +
        TOKEN_LABEL_TERTIARY +
        ' 70%)',
    backgroundSize: '200% 100%',
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
    animation: 'dsh-local-infer-shimmer 1.6s linear infinite',
};
// The DSH TextShimmer atom (a label with a sweeping highlight) with the
// card's CSS shimmer span as the fallback a host without the seed keeps. The
// running step chip wraps its label in it, so the live step reads as moving.
export function renderTextShimmer(children) {
    const seed = getPrimitivesComponent('TextShimmer');
    if (seed !== null) {
        return react.createElement(seed, null, children);
    }
    return react.createElement("span", { style: SHIMMER_TEXT_STYLE }, children);
}
//# sourceMappingURL=TextShimmer.js.map

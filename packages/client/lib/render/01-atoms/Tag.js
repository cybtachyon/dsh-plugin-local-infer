/**
 * The Tag atom: the guarded DSH Tag renderer, drawing the seed Tag (a rounded
 * semantic pill) when the host provides the primitives and the card's tone-
 * tinted native pill otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native span renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Tag
 */
import { TOKEN_ACCENT, TOKEN_FILL_ERROR, TOKEN_FILL_SUCCESS, TOKEN_LABEL_ERROR, TOKEN_LABEL_SUCCESS, TOKEN_LABEL_TERTIARY, } from "../00-global/tokens.js";
import { getPrimitivesComponent } from "../primitives-seam.js";
import { react } from "../react.js";
// The native Tag fallback's base chrome: a compact rounded pill the step
// chips and any future tag read as. The tone layer (the tagToneStyle map)
// paints the semantic color on top.
const TAG_BASE_STYLE = {
    display: 'inline-flex',
    alignItems: 'center',
    height: 20,
    padding: '0 8px',
    borderRadius: 10,
    fontSize: 11,
    lineHeight: 1,
    whiteSpace: 'nowrap',
};
// The native Tag fallback's tone layer: the semantic fill and label the four
// step tones read as, on the --dsw token families with a legacy fallback.
// The colors and two fills are the shared token vocabulary; the info fill
// (--dsw-alias-fill-accent, no tokens.ts member yet) and the quiet fill (the
// direct background-tertiary read with the 0.08 fallback) keep their literal
// spellings until TASK-022 decides those token families.
const TAG_TONE_STYLES = {
    success: {
        color: TOKEN_LABEL_SUCCESS,
        background: TOKEN_FILL_SUCCESS,
    },
    info: {
        color: TOKEN_ACCENT,
        background: 'var(--dsw-alias-fill-accent, rgba(10,132,255,0.12))',
    },
    quiet: {
        color: TOKEN_LABEL_TERTIARY,
        background: 'var(--dsw-alias-background-tertiary, rgba(128,128,128,0.08))',
    },
    danger: {
        color: TOKEN_LABEL_ERROR,
        background: TOKEN_FILL_ERROR,
    },
};
// The DSH Tag atom (a rounded semantic pill) with the card's native pill as
// the fallback a host without the seed keeps. The tone drives the semantic
// color; the seed's Tag takes the same tone contract.
export function renderTag(tone, children) {
    const seed = getPrimitivesComponent('Tag');
    if (seed !== null) {
        return react.createElement(seed, { tone }, children);
    }
    return react.createElement("span", { style: { ...TAG_BASE_STYLE, ...TAG_TONE_STYLES[tone] } }, children);
}
//# sourceMappingURL=Tag.js.map

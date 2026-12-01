/**
 * The InlineWarning atom: the per-field warning line drawn under the form
 * field its guideline anchored to, painted in the same tone contract as the
 * banner. One element per warning; the owner carries the list key.
 * @module dsh-plugin-local-infer/client/render/01-atoms/InlineWarning
 */
import { TOKEN_LABEL_ERROR, TOKEN_LABEL_TERTIARY, TOKEN_LABEL_WARNING } from "../00-global/tokens.js";
import { react } from "../react.js";
// The per-field inline warning line, painted in the same tone contract
// as the banner.
export function INLINE_WARNING_STYLE(tone) {
    return {
        fontSize: 11,
        marginTop: 2,
        color: tone === 'red'
            ? TOKEN_LABEL_ERROR
            : tone === 'amber'
                ? TOKEN_LABEL_WARNING
                : TOKEN_LABEL_TERTIARY,
    };
}
/** InlineWarning renders one anchored guideline warning line. */
export function InlineWarning(props) {
    const { warning } = props;
    return react.createElement("div", { style: INLINE_WARNING_STYLE(warning.tone) }, warning.message);
}
//# sourceMappingURL=InlineWarning.js.map

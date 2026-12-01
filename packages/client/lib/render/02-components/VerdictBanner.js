/**
 * VerdictBanner is the VRAM verdict block: the over or tight estimate's
 * detail sentence under the meter. Any other verdict status (fits,
 * not-measured) renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/VerdictBanner
 */
import { TOKEN_FILL_ERROR, TOKEN_FILL_WARNING, TOKEN_LABEL_ERROR, TOKEN_LABEL_WARNING, } from "../00-global/tokens.js";
import { react } from "../react.js";
// The VRAM verdict banner: red when the estimate is over the card's
// budget, amber when it fits.
export function BANNER_STYLE(status) {
    return {
        padding: '8px 12px',
        borderRadius: 8,
        fontSize: 12,
        background: status === 'over' ? TOKEN_FILL_ERROR : TOKEN_FILL_WARNING,
        color: status === 'over' ? TOKEN_LABEL_ERROR : TOKEN_LABEL_WARNING,
    };
}
/** VerdictBanner renders the over or tight verdict sentence. */
export function VerdictBanner(props) {
    const { verdict, t } = props;
    if (verdict === null ||
        verdict === undefined ||
        (verdict.status !== 'over' && verdict.status !== 'tight')) {
        return null;
    }
    return (react.createElement("div", { style: BANNER_STYLE(verdict.status) }, (verdict.status === 'over' ? t.over : t.tight) + ': ' + verdict.detail));
}
//# sourceMappingURL=VerdictBanner.js.map

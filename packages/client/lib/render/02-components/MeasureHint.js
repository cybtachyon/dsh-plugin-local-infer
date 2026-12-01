/**
 * MeasureHint is the not-measured hint line under the meter: it reads while
 * the meter is unpriced, the model scan found models to price against, and
 * the draft names no selected model (the three-part gate the card drew
 * inline). With a model picked, or a priced meter, the estimate needs no
 * advice and the line renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/MeasureHint
 */
import { TOKEN_LABEL_TERTIARY } from "../00-global/tokens.js";
import { react } from "../react.js";
// The hint line.
const HINT_STYLE = {
    fontSize: 12,
    color: TOKEN_LABEL_TERTIARY,
};
/** MeasureHint renders the pick-a-model hint under an unpriced meter. */
export function MeasureHint(props) {
    const { source, hasModels, hasModel, t } = props;
    if (source !== 'not-measured' || !hasModels || hasModel) {
        return null;
    }
    return react.createElement("div", { style: HINT_STYLE }, t.measureHint);
}
//# sourceMappingURL=MeasureHint.js.map

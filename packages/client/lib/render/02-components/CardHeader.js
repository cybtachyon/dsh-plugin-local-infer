/**
 * CardHeader is the card's title row: the section heading on the left, the
 * refresh and help-toggle circle buttons on the right. The refresh
 * re-fetches the read model, and the toggle flips the help state and
 * persists it; the card owns both drivers and hands them as callbacks.
 * @module dsh-plugin-local-infer/client/render/02-components/CardHeader
 */
import { react } from "../react.js";
import { CircleButton } from "../01-atoms/CircleButton.js";
// The title row: heading left, controls right, an 8 px gap between them.
const HEADER_ROW_STYLE = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
};
// The section heading.
const TITLE_STYLE = { fontWeight: 600, fontSize: 14 };
// The button cluster: the refresh and help-toggle glyphs, 8 px apart.
const CONTROLS_STYLE = { display: 'flex', alignItems: 'center', gap: 8 };
/** CardHeader renders the title row with the refresh and help-toggle buttons. */
export function CardHeader(props) {
    const { help, onRefresh, onToggleHelp, t } = props;
    return (react.createElement("div", { style: HEADER_ROW_STYLE },
        react.createElement("div", { style: TITLE_STYLE }, t.section),
        react.createElement("div", { style: CONTROLS_STYLE },
            react.createElement(CircleButton, { active: false, title: t.refresh, ariaLabel: t.refresh, onClick: onRefresh }, '↻'),
            react.createElement(CircleButton, { active: help, pressed: help, title: t.helpToggle, ariaLabel: t.helpToggle, onClick: onToggleHelp }, '?'))));
}
//# sourceMappingURL=CardHeader.js.map

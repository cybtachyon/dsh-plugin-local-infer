/**
 * The System dependencies panel: the per-dep status list, the copy/paste
 * install block, the allow-run trust gate, the Play/Run arrow (only while
 * the trust gate is on), the "Get" gate that stays disabled until every
 * dep reports satisfied, and the ghost Cancel (the performGetCancel driver)
 * that shows only while a Get run is in flight. The panel is a pure draw of the store's deps model
 * (the /local-infer/deps route's answer); the copy, allow-run, install, and
 * Get actions ride the store's deps + notes cells through the store/deps.ts
 * drivers, so the panel keeps no state of its own.
 * @module dsh-plugin-local-infer/client/render/02-components/DepsPanel
 */
import { COMPACT_RADIUS, SECTION_STYLE, TOKEN_FONT_MONO, TOKEN_LABEL_SECONDARY, TOKEN_LABEL_TERTIARY, TOKEN_STROKE, } from "../00-global/tokens.js";
import { copyInstallString, performAllowRun, performGet, performGetCancel, performInstall, } from "../../store/deps.js";
import { isGettingInFlight } from "../../store/derive.js";
import { renderButton } from "../01-atoms/Button.js";
import { renderCheckbox } from "../01-atoms/Checkbox.js";
import { renderStateDot } from "../01-atoms/StateDot.js";
import { ProcessButton } from "../01-atoms/ProcessButton.js";
import { react } from "../react.js";
// One dep row: its state dot, id, and purpose at the baseline.
const DEPS_ROW_STYLE = {
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
    fontSize: 12,
    marginTop: 2,
};
// The install block is a copy/paste target, so it gets a monospace pre with
// its own copy button. Its background keeps the direct
// --dsw-alias-background-tertiary read with the 0.08 fallback (the divergent
// pair TOKEN_FILL_LAYER_1 nests at 0.12); TASK-022 owns the reconciliation,
// and the value renders as it always has.
const INSTALL_BLOCK_STYLE = {
    margin: '8px 0',
    padding: 8,
    borderRadius: COMPACT_RADIUS,
    background: 'var(--dsw-alias-background-tertiary, rgba(128,128,128,0.08))',
    border: '1px solid ' + TOKEN_STROKE,
    fontSize: 11,
    lineHeight: 1.5,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
    fontFamily: TOKEN_FONT_MONO,
};
// stateForStatus maps a dep's status onto the DSH state-dot semantics the
// inventory cards use: a satisfied dep is done, a missing one asks
// attention, a failed one is an error, and an install in flight is the
// ongoing spinner.
const STATE_FOR_STATUS = {
    satisfied: 'done',
    missing: 'warning',
    failed: 'error',
    installing: 'ongoing',
};
/**
 * DepsPanel renders the System dependencies section from the store's deps
 * model. A null model (no route, or a re-price failure) renders nothing, so
 * a host that predates the deps route keeps the card usable. The copy
 * button hands the install block to the clipboard (the copy note reports
 * it); the allow-run checkbox persists the trust gate through a
 * settings-only save; the Play/Run arrow runs the install route and
 * re-checks the gate; the Get gate runs the build stream and stays disabled
 * until every dep is satisfied.
 */
export function DepsPanel(props) {
    const { store, t } = props;
    const state = store.getSnapshot();
    const deps = state.deps;
    if (deps === null) {
        return null;
    }
    const installCell = state.actions.install;
    const getCell = state.actions.get;
    // The deps note line: a failed install cell reads as the route's own
    // message (or the timeout marker), the way the hand-written card's
    // catch path overwrote the note; else the install ack's result note (the
    // satisfied line, or the unsatisfied dep list).
    const note = installCell.status === 'error' ? installCell.detail : state.notes.deps;
    const rows = deps.deps.map((dep) => {
        // The sudo hint is a Linux/macOS concept; a winget (Windows) host
        // installs without elevation, so the hint is suppressed there.
        const sudoHint = dep.requiresSudo && deps.packageManager !== 'winget' ? ' (sudo)' : '';
        return (react.createElement("div", { key: dep.id, style: DEPS_ROW_STYLE },
            renderStateDot(STATE_FOR_STATUS[dep.status] ?? 'idle'),
            react.createElement("span", { style: { fontWeight: 600 } }, dep.id),
            react.createElement("span", { style: { color: TOKEN_LABEL_SECONDARY } }, dep.purpose + sudoHint)));
    });
    return (react.createElement("div", { style: { marginTop: 8 } },
        react.createElement("div", { style: { display: 'flex', alignItems: 'baseline', gap: 8 } },
            react.createElement("div", { style: SECTION_STYLE }, t.depsTitle),
            deps.packageManager === null ? (react.createElement("span", { style: { fontSize: 11, color: TOKEN_LABEL_TERTIARY } }, t.pmUnknown)) : null),
        deps.deps.length > 0 ? (react.createElement("div", null, rows)) : (react.createElement("div", { style: { fontSize: 12, opacity: 0.7, marginTop: 4 } }, t.depsNone)),
        deps.installString !== '' ? (react.createElement("div", null,
            react.createElement("pre", { style: INSTALL_BLOCK_STYLE }, deps.installString),
            renderButton('ghost', {
                onClick: () => copyInstallString(store, t),
            }, state.notes.copy !== '' ? state.notes.copy : t.copy))) : null,
        deps.chatTemplate !== undefined ? (react.createElement("div", { style: { marginTop: 8 } },
            react.createElement("div", { style: { fontSize: 12, fontWeight: 600, color: TOKEN_LABEL_SECONDARY } }, t.templateAbsent),
            react.createElement("div", { style: { fontSize: 12, marginTop: 4 } }, t.templateInstructions),
            react.createElement("pre", { style: INSTALL_BLOCK_STYLE }, deps.chatTemplate.downloadCommand))) : null,
        react.createElement("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 } },
            renderCheckbox({
                checked: deps.runAllowed === true,
                onChange: (checked) => {
                    void performAllowRun(store, checked);
                },
                label: t.allowRun,
            }),
            deps.runAllowed && !deps.allSatisfied ? (react.createElement(ProcessButton, { busy: installCell.status === 'pending', label: '▶ ' + t.run, busyLabel: t.installing, variant: "ghost", onClick: () => {
                    void performInstall(store, t);
                } })) : null,
            react.createElement(ProcessButton, { busy: getCell.status === 'pending', label: t.get, busyLabel: t.getting, variant: "primary", onClick: () => {
                    void performGet(store, t);
                }, disabled: !deps.allSatisfied }),
            isGettingInFlight(state)
                ? renderButton('ghost', { onClick: () => performGetCancel(store) }, t.cancel)
                : null),
        note !== '' ? (react.createElement("div", { style: { fontSize: 12, marginTop: 4, color: TOKEN_LABEL_SECONDARY } }, note)) : null));
}
//# sourceMappingURL=DepsPanel.js.map

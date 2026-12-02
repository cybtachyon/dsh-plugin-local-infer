/**
 * The composer's per-chat Orchestrator-mode control: the compact drop-down
 * a chat composer seats beside the permission control, showing and picking
 * where this chat's orchestration artifacts go (or None, which injects no
 * Orchestrator prompt at all).
 *
 * One chat's view travels through GET /local-infer/orchestrator/session-mode
 * and its pick back through POST /local-infer/orchestrator/session-mode/save,
 * both keyed by the slot's own `sessionId` prop, so every value shown is this
 * chat's: a chat that has never picked shows the mode selected in the plug-in
 * settings, and one chat's pick never reaches another. The host payload
 * already answers whether anything is injected, so the trigger's quiet state
 * reads that answer instead of deriving one. The seat rides the orchestrator
 * route probe (the mount is TASK-010), which answers exactly when the
 * component is enabled.
 * @module dsh-plugin-local-infer/client/render/03-layouts/OrchestrationModeControl
 */
import { IconSelectPill } from "../01-atoms/IconSelectPill.js";
import { renderSelect } from "../01-atoms/Select.js";
import { fetchOrchestratorSessionMode, postOrchestratorSessionMode, } from "../../api/routes.js";
import { labels } from "../../text.js";
import { getPrimitivesComponent } from "../primitives-seam.js";
import { localeStores } from "../locale.js";
import { react } from "../react.js";
// The four rows in packages/orchestrator/src/session-mode.ts
// ORCHESTRATION_SESSION_MODES order (None first): that array owns the mode
// domain host-side, and this list is the control's own rendering of the same
// four ids. Spelled locally because the bundle must not value-import
// dsh-plugin-local-infer/orchestrator (its module graph pulls node:fs and
// node:path into the browser artifact); the two lists change together by hand,
// the same way OrchestratorCard.tsx spells dirModeItems.
const MODE_ROWS = [
    { id: 'none', labelKey: 'orchestratorModeNone', glyph: 'IconCloseCircleFillRegular' },
    { id: 'repo', labelKey: 'orchestratorModeRepo', glyph: 'IconBranchOutlineRegular' },
    { id: 'temp', labelKey: 'orchestratorModeTemp', glyph: 'IconClockOutlineRegular' },
    {
        id: 'override',
        labelKey: 'orchestratorModeOverride',
        glyph: 'IconFolderOpenOutlineRegular',
    },
];
/**
 * orchestrationModeControl builds the composer control component. It has the
 * same (react, localeRef) factory shape as card() and orchestratorCard(), so
 * the bootstrap resolves the runtime externals once per mount path and hands
 * them in the same way; the primitives come from the seam and the locale from
 * localeStores, exactly as the other two layouts do.
 */
export function orchestrationModeControl(_react, localeRef) {
    // The locale pair is created once per mount, so a language switch
    // re-renders the label table and useSyncExternalStore never re-subscribes.
    const { subscribeLocale, readLocale } = localeStores(localeRef);
    return function OrchestrationModeControl(props) {
        const active = react.useSyncExternalStore(subscribeLocale, readLocale, readLocale);
        const t = labels(active);
        const sessionId = props.sessionId;
        const [model, setModel] = react.useState(null);
        const [pending, setPending] = react.useState(null);
        // The fetch epoch: bumped once when an effect run starts and once when it
        // is retired (a chat switch or an unmount), so an answer whose run has been
        // retired reads a mismatch and lands nowhere.
        const epochRef = react.useRef(0);
        react.useEffect(() => {
            if (sessionId === undefined) {
                return;
            }
            const epoch = (epochRef.current += 1);
            fetchOrchestratorSessionMode(sessionId).then((fresh) => {
                if (epochRef.current === epoch) {
                    setModel(fresh);
                    setPending(null);
                }
            }, (error) => {
                if (epochRef.current !== epoch) {
                    return;
                }
                // The configured default keeps applying host-side, so a seat that
                // stays absent is honest where a stuck control is not.
                console.error(`[local-infer] orchestrator session mode read failed: ${error}`);
            });
            return () => {
                epochRef.current += 1;
            };
            // One fetch per chat: the composer's chat switch re-reads the new chat.
        }, [sessionId]);
        // This chat's own answer, and nothing else's: a model that names another
        // chat (a previous chat's late answer) never paints this seat.
        const settled = model !== null && model.sessionId === sessionId ? model : null;
        if (sessionId === undefined || settled === null) {
            return null;
        }
        const items = MODE_ROWS.map((row) => ({
            id: row.id,
            label: t[row.labelKey],
            Glyph: getPrimitivesComponent(row.glyph) ?? undefined,
        }));
        // The pick in flight, and only this chat's own: the trigger shows it from
        // the moment it is made (TASK-000 A4).
        const pendingMode = pending !== null && pending.session === sessionId ? pending.mode : null;
        // A chat with no pick of its own (the '' sentinel) shows the mode selected
        // in the plug-in settings, and no other chat's pick ever reaches it.
        const noPickOfOwn = settled.sessionMode === '';
        const shownMode = pendingMode ?? (noPickOfOwn ? settled.configuredMode : settled.sessionMode);
        const shown = items.find((item) => item.id === shownMode);
        const shownLabel = shown === undefined ? shownMode : shown.label;
        // Tooltip-only marker: the trigger cannot tell the setting and a pick of
        // this chat's own apart, so the note says which one the shown value is.
        const shownFromSettings = pendingMode === null && noPickOfOwn;
        const onPick = (mode) => {
            // The epoch at pick time: the read's retirement rule covers the save
            // answer too, so a pick made just before a chat switch lands nowhere.
            const epoch = epochRef.current;
            setPending({ session: sessionId, mode });
            postOrchestratorSessionMode({ session: sessionId, mode }).then((fresh) => {
                if (epochRef.current === epoch) {
                    // The answer is the fresh view, so the shown value, `injected`,
                    // and the resolved directory all move together.
                    setModel(fresh);
                    setPending(null);
                }
            }, (error) => {
                if (epochRef.current !== epoch) {
                    return;
                }
                // The pick did not land: the trigger falls back to the stored view
                // and the host's own message goes to the console.
                setPending(null);
                console.error(`[local-infer] orchestrator session mode save failed: ${error}`);
            });
        };
        const title = settled.injected
            ? t.orchestratorModeDirNote +
                ' ' +
                settled.orchestrationDir +
                (shownFromSettings ? ' ' + t.orchestratorModeFromSettings : '')
            : t.orchestratorModeOffNote;
        const Menu = getPrimitivesComponent('Menu');
        if (Menu === null) {
            // A missing seed is a fallback, not an error (the repo's standing rule
            // for every guarded renderer): the native select carries the same four
            // rows, the same shown value, and the same pick.
            return renderSelect({
                value: shownMode,
                label: shownLabel,
                items,
                onSelect: onPick,
                disabled: pendingMode !== null,
            });
        }
        // The atom is a guarded renderer returning unknown (the card's atom
        // convention), so it goes through createElement rather than JSX, the way
        // renderSelect hands SelectPill to the host Menu.
        return react.createElement(IconSelectPill, {
            Menu,
            Chevron: getPrimitivesComponent('IconChevronDownOutlineRegular') ?? undefined,
            Glyph: shown === undefined ? undefined : shown.Glyph,
            items,
            selectedId: shownMode,
            label: shownLabel,
            // The trigger names itself after the shown option, the way the
            // permission control's trigger does.
            ariaLabel: t.orchestratorModeAria + ': ' + shownLabel,
            title,
            disabled: pendingMode !== null,
            // The dimmed trigger is the host's own answer: injected false means
            // this chat gets no Orchestrator instructions at all.
            quiet: !settled.injected,
            onSelect: onPick,
        });
    };
}
//# sourceMappingURL=OrchestrationModeControl.js.map

/**
 * The card composer: the browser card's single source of truth binding plus
 * the panel layout. It calls useCardStore (the only component that does),
 * renders every panel from the store snapshot, and wires every server
 * mutation through a performAction driver. The title-bar Launch/Stop control
 * renders from deriveLifecycleControl (the single lifecycle derivation), and
 * the debounced re-price (300 ms) is the only field-edit side effect.
 *
 * The card is a thin composer: the panels (the provider list, the deps panel,
 * the logs pane, the meter, the custom-args table, the chat-template field)
 * are their own components that take the store as a prop, and the form
 * building blocks (the field renderer Field, its section wrapper
 * FormSections, the selector row LabeledSelect, the free-text rows, the
 * status lines) plus the header, banners, control row, register row, and
 * footer are components that take values and callbacks, never the store.
 * Every panel and field renders as a JSX element, never as a function
 * call: a call would run the component's hooks in the card's own hook
 * context, and the card's hook count would vary with the form model (a
 * re-price that changes the field list then throws the hook-order invariants
 * 308/310). The card owns the store
 * binding, the field-edit callbacks (the draft edits and the debounced
 * re-price), and the action wiring (the save, discard, register, unregister,
 * launch, stop, download, and chat-template drivers). The card frame style
 * (CARD_STYLE) is declared here, in the layout tier; the Orchestrator card
 * reads it from this module.
 * @module dsh-plugin-local-infer/client/render/03-layouts/Card
 */
import { TOKEN_LABEL_PRIMARY, TOKEN_RADIUS_XL, TOKEN_STROKE } from "../00-global/tokens.js";
import { Keyframes } from "../00-global/keyframes.js";
import { labels } from "../../text.js";
import { renderCheckbox } from "../01-atoms/Checkbox.js";
import { CardHeader } from "../02-components/CardHeader.js";
import { ChatTemplateStatusRow } from "../02-components/ChatTemplateStatusRow.js";
import { CustomArgsPanel } from "../02-components/CustomArgsPanel.js";
import { DepsPanel } from "../02-components/DepsPanel.js";
import { EnginePlatformSection } from "../02-components/EnginePlatformSection.js";
import { Footer } from "../02-components/Footer.js";
import { FormSections } from "../02-components/FormSections.js";
import { GuidelineBanner } from "../02-components/GuidelineBanner.js";
import { LabeledSelect } from "../02-components/LabeledSelect.js";
import { LifecycleControl } from "../02-components/LifecycleControl.js";
import { LoadingNotice } from "../02-components/LoadingNotice.js";
import { LogsPanel } from "../02-components/LogsPanel.js";
import { MeasureHint } from "../02-components/MeasureHint.js";
import { Meter } from "../02-components/Meter.js";
import { ModelDirectoryRow } from "../02-components/ModelDirectoryRow.js";
import { ModelStatusRow } from "../02-components/ModelStatusRow.js";
import { ProviderList } from "../02-components/ProviderList.js";
import { RegisterRow } from "../02-components/RegisterRow.js";
import { StatusNote } from "../02-components/StatusNote.js";
import { UnsureBanner } from "../02-components/UnsureBanner.js";
import { VerdictBanner } from "../02-components/VerdictBanner.js";
import { useChatTemplateAutoDownload } from "../02-components/useChatTemplateAutoDownload.js";
import { localeStores } from "../locale.js";
import { react } from "../react.js";
import { useCardStore } from "../../store/useCardStore.js";
import { deriveLifecycleControl, deriveProviderFormMode } from "../../store/derive.js";
import { ACTION_TIMEOUT_DETAIL } from "../../store/reducer.js";
import { repriceAll } from "../../store/deps.js";
import { retargetRunLogs } from "../../store/logs-stream.js";
import { openEntryLogs, performDraftLaunch, performDraftStop, performEntryLaunch, performEntryStop, } from "../../store/providers.js";
import { performDiscard, performDownload, performRegister, performSave, performUnregister, } from "../../store/actions.js";
import { performGetCancel } from "../../store/deps.js";
import { downloadTemplate } from "../../store/template.js";
// The card frame reads the DSH settings-card tokens the Plugins page
// cards use (0.5px stroke, xl radius, the settings-card fill), so the
// bundle's config card sits in the page with the inventory cards. The
// legacy tokens stay as fallbacks for a host without the settings-card
// family. The settings-card stroke and fill reads (and the background-
// secondary nested in the fill) are the vocabulary's only ones: the card
// frame alone paints them, so they stay literals here (TASK-022).
export const CARD_STYLE = {
    border: '0.5px solid var(--dsw-alias-settings-card-stroke, ' + TOKEN_STROKE + ')',
    borderRadius: TOKEN_RADIUS_XL,
    background: 'var(--dsw-alias-settings-card-fill, var(--dsw-alias-background-secondary, rgba(128,128,128,0.06)))',
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    fontSize: 13,
    color: TOKEN_LABEL_PRIMARY,
};
/**
 * card builds the browser card component factory. It has the same
 * (react, localeRef, primitives) shape as the placeholder the bootstrap used,
 * so plugin.ts swaps it in 1:1. The returned component calls useCardStore
 * (the only component that does), renders every panel from the store
 * snapshot, and wires every server mutation through a performAction driver.
 */
export function card(_react, localeRef, _primitives) {
    // The locale pair is created once per mount, so a language switch
    // re-renders the label table and useSyncExternalStore never re-subscribes.
    const { subscribeLocale, readLocale } = localeStores(localeRef);
    return function Card() {
        const store = useCardStore();
        const state = store.getSnapshot();
        const active = react.useSyncExternalStore(subscribeLocale, readLocale, readLocale);
        const t = labels(active);
        // The latest committed draft, mirrored into a ref so the debounced
        // re-price reads the value the user last typed, not a stale closure.
        const draftRef = react.useRef(null);
        const repriceTimerRef = react.useRef(null);
        const draft = state.draft;
        react.useEffect(() => {
            draftRef.current = draft;
        }, [draft]);
        // The debounced re-price: a field edit resets the 300 ms timer, and the
        // summary (the meter) and the deps panel re-fetch only after typing
        // pauses, so a fast keystroke stream is one round trip, not one per
        // letter. It is the only field-edit side effect.
        const scheduleReprice = () => {
            if (repriceTimerRef.current !== null) {
                clearTimeout(repriceTimerRef.current);
            }
            repriceTimerRef.current = setTimeout(() => {
                const latest = draftRef.current;
                if (latest === null) {
                    return;
                }
                void repriceAll(store, { engine: latest.engine, config: latest.config });
            }, 300);
        };
        // The initial load: with no summary and no draft, fetch the read model
        // and the deps panel from the stored config.
        react.useEffect(() => {
            const current = store.getSnapshot();
            if (current.summary === null && current.draft === null) {
                void repriceAll(store);
            }
            return () => {
                if (repriceTimerRef.current !== null) {
                    clearTimeout(repriceTimerRef.current);
                }
            };
            // The mount effect runs once; the store binding re-renders on a
            // dispatch, so the load guard reads the live snapshot.
        }, []);
        // The run-log stream's pane target (Q3): the edited provider, else the
        // latest locally started run. An editing switch retargets the single
        // attached stream, and a summary ack refreshes the page-refresh mount's
        // catch-up guess. The pane's own mount effect drives the attach; this
        // only keeps the target current.
        react.useEffect(() => {
            retargetRunLogs(store);
        }, [state.ui.editingProviderId, state.summary]);
        // The chat-template auto-download: fires once when the summary reports an
        // absent template the CLI can pull.
        useChatTemplateAutoDownload(store);
        // The field-edit callbacks. onValue updates the draft config and schedules
        // the debounced re-price; onEngine resets the config for a new engine;
        // onModelDirectory auto-fills the first default model; onPlatform edits
        // the per-engine platform entry (no re-price: the platform drives the
        // deploy step only).
        const onValue = (key, value) => {
            const current = store.getSnapshot();
            const currentDraft = current.draft;
            if (currentDraft === null) {
                return;
            }
            store.dispatch({
                type: 'draft/edit',
                // Spread the whole draft: draft/edit replaces the draft wholesale,
                // so a rebuilt literal drops every key the callback does not name
                // (the Auto Rebuild box used to uncheck itself on each field edit).
                draft: {
                    ...currentDraft,
                    config: { ...currentDraft.config, [key]: value },
                },
            });
            scheduleReprice();
        };
        const onEngine = (engine) => {
            const current = store.getSnapshot();
            const currentDraft = current.draft;
            if (currentDraft === null) {
                return;
            }
            store.dispatch({
                type: 'draft/edit',
                // Deliberately wholesale (unlike onValue and onPlatform): an engine
                // switch resets the config AND the Auto Rebuild box, which describe
                // the outgoing engine; only the engine-keyed platform record (edits
                // for every engine) carries over.
                draft: {
                    engine,
                    config: {},
                    ...(currentDraft.platform !== undefined ? { platform: currentDraft.platform } : {}),
                },
            });
            scheduleReprice();
        };
        const onModelDirectory = (value) => {
            const trimmed = value === undefined || value === null ? '' : String(value).trim();
            onValue('modelDirectory', trimmed === '' ? undefined : trimmed);
            const current = store.getSnapshot();
            const currentModel = current.draft !== null && typeof current.draft.config.model === 'string'
                ? current.draft.config.model
                : '';
            const firstDefault = (current.summary?.modelDefaults ?? [])[0];
            if (trimmed !== '' &&
                !/\s/.test(trimmed) &&
                currentModel === '' &&
                firstDefault !== undefined) {
                onValue('model', firstDefault.id);
            }
        };
        const onPlatform = (field, value) => {
            const current = store.getSnapshot();
            const currentDraft = current.draft;
            if (currentDraft === null) {
                return;
            }
            const enginePlatform = {
                ...(currentDraft.platform?.[currentDraft.engine] ?? {}),
                [field]: value,
            };
            const platform = { ...(currentDraft.platform ?? {}), [currentDraft.engine]: enginePlatform };
            store.dispatch({
                type: 'draft/edit',
                // Spread the whole draft (the onValue rule): the rebuilt literal
                // used to drop the Auto Rebuild checkbox on every platform edit.
                draft: {
                    ...currentDraft,
                    platform,
                },
            });
        };
        // The title-bar control's click: route to the owning action (the provider
        // entry's machine, or the draft's action cells) per the derivation.
        const editingId = state.ui.editingProviderId;
        const editedProvider = editingId !== null
            ? (state.summary?.providers ?? []).find((provider) => provider.id === editingId)
            : undefined;
        const control = deriveLifecycleControl(state, t);
        const onControlClick = () => {
            if (control.target === 'entry' && editedProvider !== undefined) {
                if (control.action === 'stop') {
                    performEntryStop(store, editedProvider);
                }
                else if (control.action === 'logs') {
                    openEntryLogs(store, editedProvider);
                }
                else if (control.action === 'launch') {
                    // The title-bar Launch of an open provider form submits the draft
                    // (an unedited draft equals the stored values). The store is read
                    // at click time, not the render's state, so the newest edit lands.
                    // The launch writes no settings: Save and Discard stay the only
                    // persistence paths.
                    performEntryLaunch(store, editedProvider, t, store.getSnapshot().draft ?? undefined);
                }
            }
            else if (control.target === 'draft') {
                if (control.action === 'launch') {
                    void performDraftLaunch(store, t);
                }
                else if (control.action === 'stop') {
                    void performDraftStop(store, t);
                }
            }
        };
        // The loading state: with no summary or no draft yet landed, the card
        // shows the load line (the note, or the loading label). One guard covers
        // both missing reads: no summary and no draft is the empty-card case the
        // old first branch spelled out, and it is already inside this condition.
        const summary = state.summary;
        const currentDraft = state.draft;
        if (summary === null || currentDraft === null) {
            return (react.createElement("div", { style: CARD_STYLE },
                react.createElement(LoadingNotice, { summaryNote: state.summaryNote, t: t })));
        }
        const formModel = summary.formModel;
        const inlineWarnings = summary.warningsModel?.inline ?? {};
        const banner = summary.warningsModel?.banner;
        const providerFormMode = deriveProviderFormMode(state);
        // The engine entry the build-mode and platform rows price.
        const engineEntry = (summary.engines ?? []).find((entry) => entry.id === currentDraft.engine);
        const buildModes = [];
        if (engineEntry?.supports.local) {
            buildModes.push('local');
        }
        if (engineEntry?.supports.docker) {
            buildModes.push('docker');
        }
        const buildMode = typeof currentDraft.config.buildMode === 'string'
            ? currentDraft.config.buildMode
            : buildModes[0] ?? 'local';
        const enginePlatform = (currentDraft.platform ?? {})[currentDraft.engine] ?? {};
        // The model value and the model items the Model dropdown offers.
        const modelValue = typeof currentDraft.config.model === 'string' ? currentDraft.config.model : '';
        const modelItems = [
            { id: '', label: t.modelAuto },
            ...(summary.modelDefaults ?? []).map((model) => ({ id: model.id, label: model.label })),
            ...(summary.modelFiles ?? []).map((file) => ({ id: file, label: file })),
        ];
        // The download and register cells the form's notes render from.
        const downloadCell = state.actions.download;
        const registerCell = state.actions.register;
        const unregisterCell = state.actions.unregister;
        const launchCell = state.actions.launch;
        const stopCell = state.actions.stop;
        return (react.createElement("div", { style: CARD_STYLE },
            react.createElement(Keyframes, null),
            react.createElement(UnsureBanner, { banner: summary.unsureBanner }),
            react.createElement(CardHeader, { help: state.ui.help, onRefresh: () => {
                    void repriceAll(store);
                }, onToggleHelp: () => {
                    store.dispatch({
                        type: 'ui/patch',
                        patch: { help: !state.ui.help },
                    });
                    void performSave(store, t);
                }, t: t }),
            react.createElement(ProviderList, { store: store, t: t }),
            providerFormMode !== 'collapsed' ? (react.createElement("div", { style: { display: 'flex', flexDirection: 'column' } },
                react.createElement(LabeledSelect, { label: t.engine, value: currentDraft.engine, selectedLabel: engineEntry?.label ?? currentDraft.engine, items: (summary.engines ?? []).map((engine) => ({
                        id: engine.id,
                        label: engine.label,
                    })), onSelect: (id) => onEngine(id), help: state.ui.help, helpText: t.engineHelp }),
                (summary.modelDefaults ?? []).length > 0 || (summary.modelFiles ?? []).length > 0 ? (react.createElement("div", null,
                    react.createElement(LabeledSelect, { label: t.model, value: modelValue, selectedLabel: modelItems.find((item) => item.id === modelValue)?.label ?? t.modelAuto, items: modelItems, onSelect: (id) => onValue('model', id === '' ? undefined : id), help: state.ui.help, helpText: t.modelHelp }))) : null,
                buildModes.length > 0 ? (react.createElement("div", null,
                    react.createElement(LabeledSelect, { label: t.build, value: buildMode, selectedLabel: buildModes.find((mode) => mode === buildMode) === 'local'
                            ? t.buildLocal
                            : t.buildDocker, items: buildModes.map((mode) => ({
                            id: mode,
                            label: mode === 'local' ? t.buildLocal : t.buildDocker,
                        })), onSelect: (id) => onValue('buildMode', id), help: state.ui.help, helpText: t.buildHelp }))) : null,
                react.createElement(ModelDirectoryRow, { value: typeof currentDraft.config.modelDirectory === 'string'
                        ? currentDraft.config.modelDirectory
                        : '', modelDirectory: summary.modelDirectory, onDirectory: onModelDirectory, help: state.ui.help, t: t }),
                react.createElement(ModelStatusRow, { status: summary.modelStatus, cell: downloadCell, onDownload: () => {
                        void performDownload(store, t);
                    }, t: t }),
                downloadCell.status !== 'idle' && downloadCell.detail !== '' ? (react.createElement(StatusNote, { text: downloadCell.detail === ACTION_TIMEOUT_DETAIL
                        ? t.downloadFailed
                        : downloadCell.detail })) : null,
                summary.chatTemplateStatus !== null &&
                    summary.chatTemplateStatus !== undefined &&
                    !summary.chatTemplateStatus.present
                    ? (react.createElement(ChatTemplateStatusRow, { status: summary.chatTemplateStatus, cell: state.templateActions.download, onDownload: () => {
                            const status = store.getSnapshot().summary?.chatTemplateStatus;
                            if (status !== null && status !== undefined) {
                                void downloadTemplate(store, status.repo);
                            }
                        }, t: t }))
                    : null,
                react.createElement(EnginePlatformSection, { enginePlatform: enginePlatform, engineEntry: engineEntry, buildMode: buildMode, onPlatform: onPlatform, help: state.ui.help, t: t }),
                react.createElement(FormSections, { formModel: formModel, currentDraft: currentDraft, onValue: onValue, inlineWarnings: inlineWarnings, help: state.ui.help, t: t }),
                react.createElement(GuidelineBanner, { banner: banner, t: t }),
                react.createElement(Meter, { meter: summary.meterModel, t: t }),
                react.createElement(MeasureHint, { source: summary.meterModel.source, hasModels: (summary.models ?? []).length > 0, hasModel: Boolean(currentDraft.config.model), t: t }),
                react.createElement(VerdictBanner, { verdict: summary.verdict, t: t }),
                react.createElement(CustomArgsPanel, { store: store, t: t }),
                react.createElement(DepsPanel, { store: store, t: t }),
                react.createElement(LogsPanel, { store: store, t: t }),
                react.createElement("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 } },
                    react.createElement(LifecycleControl, { control: control, onControlClick: onControlClick, onCancel: () => performGetCancel(store), cancelLabel: t.cancel }),
                    renderCheckbox({
                        checked: currentDraft.autoRebuild ?? false,
                        onChange: (next) => {
                            // The checkbox rides the draft (TASK-007 owns its tests):
                            // it persists with the provider on the next Save.
                            store.dispatch({
                                type: 'draft/edit',
                                draft: { ...currentDraft, autoRebuild: next },
                            });
                        },
                        label: t.autoRebuild,
                    })),
                launchCell.status === 'error' && launchCell.detail !== '' ? (react.createElement(StatusNote, { text: launchCell.detail === ACTION_TIMEOUT_DETAIL ? t.launchFailed : launchCell.detail })) : null,
                stopCell.status === 'error' && stopCell.detail !== '' ? (react.createElement(StatusNote, { text: stopCell.detail === ACTION_TIMEOUT_DETAIL ? t.stopFailed : stopCell.detail })) : null,
                react.createElement(RegisterRow, { registerCell: registerCell, unregisterCell: unregisterCell, dirty: state.dirty, help: state.ui.help, agentDefault: state.ui.agentDefault, registered: summary.registered === true, onRegister: () => {
                        void performRegister(store, t);
                    }, onUnregister: () => {
                        void performUnregister(store, t);
                    }, onAgentDefaultChange: (next) => {
                        store.dispatch({ type: 'ui/patch', patch: { agentDefault: next } });
                    }, t: t }))) : null,
            react.createElement(Footer, { savePending: state.actions.save.status === 'pending', onSave: () => {
                    void performSave(store, t);
                }, onDiscard: () => {
                    performDiscard(store);
                }, t: t }),
            state.summaryNote !== '' ? react.createElement(StatusNote, { text: state.summaryNote }) : null));
    };
}
//# sourceMappingURL=Card.js.map

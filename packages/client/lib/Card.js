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
 * are their own components that take the store as a prop, and the form fields
 * (the renderField renderer) are drawn inline. Every panel and field renders
 * as a JSX element, never as a function call: a call would run the component's
 * hooks in the card's own hook context, and the card's hook count would vary
 * with the form model (a re-price that changes the field list then throws the
 * hook-order invariants 308/310). The card owns the store
 * binding, the field-edit callbacks (the draft edits and the debounced
 * re-price), and the action wiring (the save, discard, register, unregister,
 * launch, stop, download, and chat-template drivers).
 * @module dsh-plugin-local-infer/client/Card
 */
import { BANNER_STYLE, CARD_STYLE, FOOTER_STYLE, HELP_BUTTON_STYLE, INLINE_WARNING_STYLE, WARNING_BANNER_STYLE, } from "./styles.js";
import { GHOST_BUTTON, INPUT_STYLE, LABEL_STYLE, ROW_STYLE, SECTION_STYLE, SUDO_STATE_LABEL_COLOR, } from "./render/00-global/tokens.js";
import { labels } from "./text.js";
import { renderButton, renderCheckbox, renderHelpRow, renderProcessButton, renderProgressStrip, renderSelect, } from "./render/primitives.js";
import { react } from "./render/react.js";
import { NumberField } from "./render/NumberField.js";
import { ChatTemplateField, ChatTemplateStatusRow, useChatTemplateAutoDownload, } from "./render/ChatTemplateField.js";
import { Meter } from "./render/Meter.js";
import { CustomArgsPanel } from "./render/CustomArgsPanel.js";
import { DepsPanel } from "./render/DepsPanel.js";
import { ProviderList } from "./render/ProviderList.js";
import { LogsPanel } from "./render/LogsPanel.js";
import { useCardStore } from "./store/useCardStore.js";
import { deriveLifecycleControl, deriveProviderFormMode, } from "./store/derive.js";
import { repriceAll } from "./store/deps.js";
import { retargetRunLogs } from "./store/logs-stream.js";
import { openEntryLogs, performDraftLaunch, performDraftStop, performEntryLaunch, performEntryStop, } from "./store/providers.js";
import { performDiscard, performDownload, performRegister, performSave, performUnregister, } from "./store/actions.js";
import { performGetCancel } from "./store/deps.js";
import { downloadTemplate } from "./store/template.js";
/**
 * localeStores builds the useSyncExternalStore locale pair over the handle:
 * a subscribe that binds to the current seam (a no-op while it is null) and
 * a reader of the active locale id. Each card factory calls it once per
 * mount, so the closures stay stable across renders and the hook does not
 * re-subscribe.
 */
export function localeStores(localeRef) {
    return {
        subscribeLocale: (onChange) => {
            const locale = localeRef.current;
            return locale ? locale.subscribe(onChange) : () => { };
        },
        readLocale: () => {
            const locale = localeRef.current;
            return locale ? locale.getSnapshot().active : '';
        },
    };
}
// renderField draws one form-model field: the control the field's control
// kind names (checkbox, dropdown, slider plus number, the chat-template combo,
// or a free-text input), the field label, the disabled reason, the help row,
// and the inline warnings anchored to the field. The combo field (the chat
// template) renders its own labeled rows, so it skips the outer label.
function renderField(props) {
    const { field, onValue, inlineWarnings, help, t } = props;
    const value = field.value;
    const control = field.control;
    let input;
    let comboField = false;
    if (control.kind === 'checkbox') {
        // The checkbox is a bare native control, not a field: it keeps the
        // browser's box size (the 32px input style would stretch it).
        input = (react.createElement("input", { type: "checkbox", checked: value === true, disabled: field.disabled, style: {
                accentColor: 'var(--dsw-alias-accent, #0a84ff)',
                colorScheme: 'light dark',
                opacity: field.disabled ? 0.5 : 1,
            }, onChange: (event) => onValue(field.key, event.target.checked) }));
    }
    else if (control.kind === 'dropdown') {
        // The enum options plus the '' row the native select cleared with: the
        // pill's first menu row, the one an empty value selects.
        const dropdownItems = [
            { id: '', label: '—' },
            ...control.options.map((option) => ({
                id: String(option.value),
                label: option.note !== undefined ? option.label + ' · ' + option.note : option.label,
            })),
        ];
        const dropdownValue = value === undefined || value === null ? '' : String(value);
        const dropdownLabel = dropdownItems.find((item) => item.id === dropdownValue)?.label ?? '—';
        input = renderSelect({
            value: dropdownValue,
            label: dropdownLabel,
            items: dropdownItems,
            onSelect: (id) => onValue(field.key, id === '' ? undefined : id),
            disabled: field.disabled,
        });
    }
    else if (control.kind === 'slider') {
        // The readout is a number input, not a label: type a value or use the
        // spin buttons, and the slider and the estimate follow. The unit moves to
        // a small label beside the input, because a native number input cannot
        // carry suffix text. The range strip's cap is the hardware-priced
        // sliderMax when the form declares one, else the static max, else 100.
        const numeric = typeof value === 'number' ? value : undefined;
        const sliderCap = control.sliderMax !== undefined
            ? control.sliderMax
            : control.max !== undefined
                ? control.max
                : 100;
        const unitLabel = control.unit ? (react.createElement("span", { style: {
                width: 48,
                flex: 'none',
                fontSize: 11,
                color: 'var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))',
            } }, control.unit)) : null;
        const numberControl = {};
        if (control.min !== undefined) {
            numberControl.min = control.min;
        }
        if (control.max !== undefined) {
            numberControl.max = control.max;
        }
        if (control.step !== undefined) {
            numberControl.step = control.step;
        }
        // A JSX element, not a function call: a call would run NumberField's
        // hooks in the card's own hook context, and the card's hook count would
        // vary with the field list (a re-price that changes the form model then
        // throws the hook-order invariants 308/310).
        const numberEntry = (react.createElement(NumberField, { field: { key: field.key, value: numeric, disabled: field.disabled }, control: numberControl, onValue: onValue }));
        if (control.slider === false) {
            // A plain number entry: no range strip (the port field's case).
            input = (react.createElement("span", { style: { display: 'flex', alignItems: 'center', gap: 8, flex: 1 } },
                numberEntry,
                unitLabel));
        }
        else {
            input = (react.createElement("span", { style: { display: 'flex', alignItems: 'center', gap: 8, flex: 1 } },
                react.createElement("input", { type: "range", style: {
                        flex: 1,
                        accentColor: 'var(--dsw-alias-accent, #0a84ff)',
                        colorScheme: 'light dark',
                    }, disabled: field.disabled, min: control.min !== undefined ? control.min : 0, max: sliderCap, step: control.step !== undefined ? control.step : 1, value: numeric !== undefined ? numeric : control.min !== undefined ? control.min : 0, onChange: (event) => onValue(field.key, Number(event.target.value)) }),
                numberEntry,
                unitLabel));
        }
    }
    else if (control.kind === 'combo') {
        // The chat template: a preset dropdown (shipped presets plus a Custom
        // entry) and a "Custom Chat template" text field that shows while the
        // preset is Custom. The ChatTemplateField owns both rows and the single
        // effective value, so the finicky free-text combo is gone.
        comboField = true;
        input = (react.createElement(ChatTemplateField, { field: {
                key: field.key,
                value: value === undefined || value === null ? '' : String(value),
                disabled: field.disabled,
            }, control: {
                options: control.options.map((option) => ({
                    value: String(option.value),
                    label: option.label,
                    ...(option.note !== undefined ? { note: option.note } : {}),
                })),
            }, onValue: onValue, t: t }));
    }
    else {
        // text and picker both render a free-text input; the browser has no
        // native directory picker, so the path is typed.
        const placeholder = control.kind === 'text' ? control.placeholder : undefined;
        input = (react.createElement("input", { type: "text", style: { ...INPUT_STYLE, ...(field.disabled ? { opacity: 0.5 } : {}) }, disabled: field.disabled, value: value === undefined || value === null ? '' : String(value), placeholder: placeholder ?? '', onChange: (event) => onValue(field.key, event.target.value) }));
    }
    // A combo field renders its own labeled rows, so it skips the outer field
    // label and the disabled-reason span (the text field greys itself out while
    // disabled).
    const body = comboField ? (input) : (react.createElement("div", { style: ROW_STYLE },
        react.createElement("label", { style: LABEL_STYLE }, field.label),
        input,
        field.disabled && field.disabledReason ? (react.createElement("span", { style: {
                fontSize: 11,
                color: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
            } }, field.disabledReason)) : null));
    return (react.createElement("div", { style: { marginTop: 6 } },
        body,
        help ? renderHelpRow(field.description) : null,
        inlineWarnings.map((warning) => (react.createElement("div", { key: warning.id, style: INLINE_WARNING_STYLE(warning.tone) }, warning.message)))));
}
// renderTitleBarControl draws the title-bar Launch/Stop control from the
// lifecycle spec: the phase throbber (no click), the ghost Stop, the red
// Logs, the getting throbber with the progress strip and the ghost Cancel,
// and the draft Launch/Stop. The 'getting' branch renders the throbber and
// the thin progress strip as one flex row: the readout button on the left,
// the strip stretching the remaining width, and the ghost Cancel (the
// performGetCancel driver) after the strip. A null progress renders no
// strip (the readout alone carries the branch). A warn phase (the sudo
// wait) wraps its throbber in the warning-token color: the busy button
// reads color: 'inherit', so the wrapper paints the label text (the
// throbber keeps its own token colors).
function renderTitleBarControl(control, onControlClick, onCancel, cancelLabel) {
    if (control.kind === 'phase') {
        const throbber = renderProcessButton({
            busy: true,
            label: control.label,
            busyLabel: control.busyLabel,
            variant: control.variant,
            onClick: () => { },
        });
        return control.warn === true ? (react.createElement("span", { style: { color: SUDO_STATE_LABEL_COLOR } }, throbber)) : (throbber);
    }
    if (control.kind === 'stop') {
        return renderButton('ghost', { onClick: onControlClick }, control.label);
    }
    if (control.kind === 'logs') {
        return (react.createElement("button", { type: "button", onClick: onControlClick, style: { color: 'var(--dsw-alias-label-error, #ff3b30)', ...GHOST_BUTTON }, "aria-label": control.label }, control.label));
    }
    if (control.kind === 'getting') {
        return (react.createElement(react.Fragment, null,
            renderProcessButton({
                busy: control.busy,
                label: control.label,
                busyLabel: control.busyLabel,
                variant: control.variant,
                onClick: onControlClick,
                disabled: control.disabled,
            }),
            renderProgressStrip(control.progress),
            renderButton('ghost', { onClick: onCancel }, cancelLabel)));
    }
    return renderProcessButton({
        busy: control.busy,
        label: control.label,
        busyLabel: control.busyLabel,
        variant: control.variant,
        onClick: onControlClick,
        disabled: control.disabled,
    });
}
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
        // The loading state: with no summary and no draft, the card shows the
        // load line (the note, or the loading label).
        if (state.summary === null && state.draft === null) {
            return (react.createElement("div", { style: CARD_STYLE },
                react.createElement("div", null, state.summaryNote !== '' ? state.summaryNote + ' ' + t.retry : t.loading)));
        }
        const summary = state.summary;
        const currentDraft = state.draft;
        if (summary === null || currentDraft === null) {
            return (react.createElement("div", { style: CARD_STYLE },
                react.createElement("div", null, state.summaryNote !== '' ? state.summaryNote + ' ' + t.retry : t.loading)));
        }
        const formModel = summary.formModel;
        const hasFields = formModel.sections.some((section) => section.fields.length > 0);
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
            react.createElement("style", null, '@keyframes dsh-local-infer-spin { to { transform: rotate(360deg); } }' +
                '@keyframes dsh-local-infer-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }'),
            summary.unsureBanner !== null && summary.unsureBanner !== undefined ? (react.createElement("div", { style: {
                    marginBottom: 12,
                    padding: 12,
                    borderRadius: 8,
                    backgroundColor: 'var(--dsw-alias-surface-secondary, rgba(0,0,0,0.04))',
                    border: '1px solid var(--dsw-alias-stroke-secondary, rgba(0,0,0,0.08))',
                } },
                react.createElement("div", { style: {
                        fontSize: 12,
                        lineHeight: 1.5,
                        color: 'var(--dsw-alias-label-primary, rgba(0,0,0,0.8))',
                        whiteSpace: 'pre-line',
                    } }, summary.unsureBanner.message),
                summary.unsureBanner.killCommands.length > 0 ? (react.createElement("textarea", { readOnly: true, value: summary.unsureBanner.killCommands.join('\n'), style: {
                        marginTop: 8,
                        width: '100%',
                        minHeight: 48,
                        fontSize: 11,
                        fontFamily: 'var(--dsw-alias-font-mono, monospace)',
                        colorScheme: 'light dark',
                        resize: 'vertical',
                    } })) : null)) : null,
            react.createElement("div", { style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                } },
                react.createElement("div", { style: { fontWeight: 600, fontSize: 14 } }, t.section),
                react.createElement("div", { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                    react.createElement("button", { type: "button", style: HELP_BUTTON_STYLE(false), title: t.refresh, "aria-label": t.refresh, onClick: () => {
                            void repriceAll(store);
                        } }, '↻'),
                    react.createElement("button", { type: "button", style: HELP_BUTTON_STYLE(state.ui.help), title: t.helpToggle, "aria-label": t.helpToggle, "aria-pressed": state.ui.help, onClick: () => {
                            store.dispatch({
                                type: 'ui/patch',
                                patch: { help: !state.ui.help },
                            });
                            void performSave(store, t);
                        } }, '?'))),
            react.createElement(ProviderList, { store: store, t: t }),
            providerFormMode !== 'collapsed' ? (react.createElement("div", { style: { display: 'flex', flexDirection: 'column' } },
                react.createElement("div", { style: ROW_STYLE },
                    react.createElement("label", { style: LABEL_STYLE }, t.engine),
                    renderSelect({
                        value: currentDraft.engine,
                        label: (summary.engines ?? []).find((entry) => entry.id === currentDraft.engine)
                            ?.label ?? currentDraft.engine,
                        items: (summary.engines ?? []).map((engine) => ({
                            id: engine.id,
                            label: engine.label,
                        })),
                        onSelect: (id) => onEngine(id),
                    })),
                state.ui.help ? renderHelpRow(t.engineHelp) : null,
                (summary.modelDefaults ?? []).length > 0 || (summary.modelFiles ?? []).length > 0 ? (react.createElement("div", null,
                    react.createElement("div", { style: ROW_STYLE },
                        react.createElement("label", { style: LABEL_STYLE }, t.model),
                        renderSelect({
                            value: modelValue,
                            label: modelItems.find((item) => item.id === modelValue)?.label ?? t.modelAuto,
                            items: modelItems,
                            onSelect: (id) => onValue('model', id === '' ? undefined : id),
                        })),
                    state.ui.help ? renderHelpRow(t.modelHelp) : null)) : null,
                buildModes.length > 0 ? (react.createElement("div", null,
                    react.createElement("div", { style: ROW_STYLE },
                        react.createElement("label", { style: LABEL_STYLE }, t.build),
                        renderSelect({
                            value: buildMode,
                            label: buildModes.find((mode) => mode === buildMode) === 'local'
                                ? t.buildLocal
                                : t.buildDocker,
                            items: buildModes.map((mode) => ({
                                id: mode,
                                label: mode === 'local' ? t.buildLocal : t.buildDocker,
                            })),
                            onSelect: (id) => onValue('buildMode', id),
                        })),
                    state.ui.help ? renderHelpRow(t.buildHelp) : null)) : null,
                react.createElement("div", null,
                    react.createElement("div", { style: ROW_STYLE },
                        react.createElement("label", { style: LABEL_STYLE }, t.modelDirectory),
                        react.createElement("input", { style: INPUT_STYLE, type: "text", value: typeof currentDraft.config.modelDirectory === 'string'
                                ? currentDraft.config.modelDirectory
                                : '',
                            // An empty field means the derived default: the placeholder
                            // shows the resolved directory (the override, the hf
                            // download snapshot, or the hub cache root) the summary
                            // derives per read, so the effective path stays visible
                            // without being stored as an override.
                            placeholder: typeof summary.modelDirectory === 'string' && summary.modelDirectory !== ''
                                ? summary.modelDirectory
                                : t.dirPlaceholder, onChange: (event) => onModelDirectory(event.target.value) })),
                    state.ui.help ? renderHelpRow(t.modelDirHelp) : null),
                summary.modelStatus !== null && summary.modelStatus !== undefined && !summary.modelStatus.present
                    ? summary.modelStatus.hfCli ? (react.createElement("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 } },
                        react.createElement("span", { style: {
                                flex: 1,
                                minWidth: 0,
                                fontSize: 12,
                                wordBreak: 'break-all',
                                fontFamily: 'var(--dsw-alias-font-mono, ui-monospace, monospace)',
                            } }, t.hfCliDetected + ' ' + summary.modelStatus.downloadCommand),
                        renderProcessButton({
                            busy: downloadCell.status === 'pending',
                            label: t.download,
                            busyLabel: t.downloading,
                            variant: 'ghost',
                            onClick: () => {
                                void performDownload(store, t);
                            },
                        }))) : (react.createElement("div", { style: { fontSize: 12, marginTop: 4 } },
                        t.noHfCli + ' ',
                        react.createElement("a", { href: summary.modelStatus.url, target: "_blank", rel: "noreferrer", style: { color: 'var(--dsw-alias-accent, #0a84ff)' } }, summary.modelStatus.url)))
                    : null,
                downloadCell.status !== 'idle' && downloadCell.detail !== '' ? (react.createElement("div", { style: { fontSize: 12 } },
                    downloadCell.status === 'ok' ? t.downloaded : t.downloadFailed,
                    downloadCell.detail !== t.downloaded && downloadCell.detail !== ''
                        ? ': ' + downloadCell.detail
                        : '')) : null,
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
                react.createElement("div", null,
                    react.createElement("div", { style: SECTION_STYLE }, t.enginePlatform),
                    react.createElement("div", { style: ROW_STYLE },
                        react.createElement("label", { style: LABEL_STYLE }, t.engineDirectory),
                        react.createElement("input", { style: INPUT_STYLE, type: "text", value: typeof enginePlatform.engineDirectory === 'string'
                                ? enginePlatform.engineDirectory
                                : '',
                            // An empty field means the plugin's default checkout home
                            // (~/.cache/dsh/infer/<engine>): the placeholder names the
                            // real path so the effective location shows without being
                            // stored into the platform config.
                            placeholder: engineEntry?.defaultEngineDirectory !== undefined
                                ? engineEntry.defaultEngineDirectory
                                : t.dirPlaceholder, onChange: (event) => onPlatform('engineDirectory', event.target.value === '' ? undefined : event.target.value) })),
                    state.ui.help ? renderHelpRow(t.engineDirHelp) : null,
                    react.createElement("div", { style: ROW_STYLE },
                        react.createElement("label", { style: LABEL_STYLE }, t.engineFork),
                        react.createElement("input", { style: INPUT_STYLE, type: "text", value: typeof enginePlatform.engineFork === 'string'
                                ? enginePlatform.engineFork
                                : '', placeholder: t.forkPlaceholder, onChange: (event) => onPlatform('engineFork', event.target.value === '' ? undefined : event.target.value) })),
                    state.ui.help ? renderHelpRow(t.engineForkHelp) : null,
                    buildMode === 'local' ? (react.createElement("div", null,
                        react.createElement("div", { style: ROW_STYLE },
                            react.createElement("label", { style: LABEL_STYLE }, t.buildCommands),
                            react.createElement("input", { style: INPUT_STYLE, type: "text", value: typeof enginePlatform.buildCommands === 'string'
                                    ? enginePlatform.buildCommands
                                    : '', placeholder: engineEntry?.defaultBuildCommand !== undefined
                                    ? engineEntry.defaultBuildCommand
                                    : '', onChange: (event) => onPlatform('buildCommands', event.target.value === '' ? undefined : event.target.value) })),
                        state.ui.help ? renderHelpRow(t.buildCommandsHelp) : null)) : null,
                    buildMode === 'docker' ? (react.createElement("div", null,
                        react.createElement("div", { style: ROW_STYLE },
                            react.createElement("label", { style: LABEL_STYLE }, t.dockerTag),
                            react.createElement("input", { style: INPUT_STYLE, type: "text", value: typeof enginePlatform.dockerTag === 'string'
                                    ? enginePlatform.dockerTag
                                    : '', placeholder: engineEntry?.defaultDockerTag !== undefined
                                    ? engineEntry.defaultDockerTag
                                    : '', onChange: (event) => onPlatform('dockerTag', event.target.value === '' ? undefined : event.target.value) })),
                        state.ui.help ? renderHelpRow(t.dockerTagHelp) : null)) : null),
                hasFields
                    ? formModel.sections.map((section) => (react.createElement("div", { key: section.group },
                        react.createElement("div", { style: SECTION_STYLE }, section.group),
                        section.fields.map((field) => {
                            // The field value binds to the local draft, not the server
                            // render model, so a typed keystroke shows in the input
                            // immediately. The server model (field.value) resolves the
                            // spec default and only surfaces after the debounced
                            // re-price settles. A key the user has not edited is
                            // absent from the draft, so it falls back to the model.
                            const draftValue = currentDraft.config[field.key];
                            const effectiveField = draftValue !== undefined
                                ? { ...field, value: draftValue }
                                : field;
                            return (react.createElement("div", { key: field.key }, renderField({
                                field: effectiveField,
                                onValue,
                                inlineWarnings: inlineWarnings[field.key] ?? [],
                                help: state.ui.help,
                                t,
                            })));
                        }))))
                    : (react.createElement("div", { style: { fontSize: 12, opacity: 0.7 } }, t.noParameters)),
                banner?.visible ? (react.createElement("div", { style: WARNING_BANNER_STYLE(banner.level === 'error' ? 'red' : banner.level === 'warn' ? 'amber' : 'neutral') },
                    react.createElement("div", { style: { fontWeight: 600, marginBottom: 4 } }, banner.count +
                        ' ' +
                        (banner.count === 1 ? t.guidelineOne : t.guidelineMany) +
                        ' ' +
                        t.fired),
                    banner.warnings.map((warning) => (react.createElement("div", { key: warning.id }, warning.message))))) : null,
                react.createElement(Meter, { meter: summary.meterModel, t: t }),
                summary.meterModel.source === 'not-measured' &&
                    (summary.models ?? []).length > 0 &&
                    !currentDraft.config.model ? (react.createElement("div", { style: {
                        fontSize: 12,
                        color: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
                    } }, t.measureHint)) : null,
                summary.verdict && (summary.verdict.status === 'over' || summary.verdict.status === 'tight') ? (react.createElement("div", { style: BANNER_STYLE(summary.verdict.status) }, (summary.verdict.status === 'over' ? t.over : t.tight) +
                    ': ' +
                    summary.verdict.detail)) : null,
                react.createElement(CustomArgsPanel, { store: store, t: t }),
                react.createElement(DepsPanel, { store: store, t: t }),
                react.createElement(LogsPanel, { store: store, t: t }),
                react.createElement("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 } },
                    renderTitleBarControl(control, onControlClick, () => performGetCancel(store), t.cancel),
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
                launchCell.status === 'error' && launchCell.detail !== '' ? (react.createElement("div", { style: { fontSize: 12 } }, launchCell.detail === 'timeout'
                    ? t.launchFailed
                    : launchCell.detail)) : null,
                stopCell.status === 'error' && stopCell.detail !== '' ? (react.createElement("div", { style: { fontSize: 12 } }, stopCell.detail === 'timeout' ? t.stopFailed : stopCell.detail)) : null,
                react.createElement("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 } },
                    renderButton('ghost', {
                        onClick: () => {
                            void performRegister(store, t);
                        },
                        disabled: registerCell.status === 'pending' || state.dirty,
                    }, t.register),
                    renderCheckbox({
                        checked: state.ui.agentDefault,
                        onChange: (next) => {
                            store.dispatch({ type: 'ui/patch', patch: { agentDefault: next } });
                        },
                        label: t.registerDefault,
                    }),
                    summary.registered === true
                        ? renderButton('ghost', {
                            onClick: () => {
                                void performUnregister(store, t);
                            },
                            disabled: unregisterCell.status === 'pending',
                        }, t.unregister)
                        : null),
                state.dirty && state.ui.help ? renderHelpRow(t.registerNeedsSave) : null,
                registerCell.status !== 'idle' && registerCell.detail !== '' ? (react.createElement("div", { style: { fontSize: 12 } }, registerCell.status === 'ok'
                    ? registerCell.detail
                    : t.registerFailed +
                        (registerCell.detail !== 'timeout' ? ': ' + registerCell.detail : ''))) : null)) : null,
            react.createElement("div", { style: FOOTER_STYLE },
                renderButton('ghost', {
                    onClick: () => {
                        performDiscard(store);
                    },
                }, t.discard),
                renderButton('primary', {
                    onClick: () => {
                        void performSave(store, t);
                    },
                    disabled: state.actions.save.status === 'pending',
                }, state.actions.save.status === 'pending' ? t.saving : t.save)),
            state.summaryNote !== '' ? react.createElement("div", { style: { fontSize: 12 } }, state.summaryNote) : null));
    };
}
//# sourceMappingURL=Card.js.map

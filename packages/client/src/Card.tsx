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
 * status lines) are components that take values and callbacks, never the
 * store. Every panel and field renders as a JSX element, never as a function
 * call: a call would run the component's hooks in the card's own hook
 * context, and the card's hook count would vary with the form model (a
 * re-price that changes the field list then throws the hook-order invariants
 * 308/310). The card owns the store
 * binding, the field-edit callbacks (the draft edits and the debounced
 * re-price), and the action wiring (the save, discard, register, unregister,
 * launch, stop, download, and chat-template drivers).
 * @module dsh-plugin-local-infer/client/Card
 */

import type { ReactNode } from 'react'
import { BANNER_STYLE, CARD_STYLE, FOOTER_STYLE, WARNING_BANNER_STYLE } from './styles.ts'
import { GHOST_BUTTON, SUDO_STATE_LABEL_COLOR } from './render/00-global/tokens.ts'
import { Keyframes } from './render/00-global/keyframes.ts'
import { labels } from './text.ts'
import { renderButton, renderCheckbox, renderProgressStrip } from './render/primitives.tsx'
import { type PrimitivesModule } from './render/primitives-seam.ts'
import { localeStores, type LocaleRef } from './render/locale.ts'
import { react } from './render/react.ts'
import { CircleButton } from './render/01-atoms/CircleButton.tsx'
import { HelpRow } from './render/01-atoms/HelpRow.tsx'
import { ProcessButton } from './render/01-atoms/ProcessButton.tsx'
import { ChatTemplateStatusRow } from './render/02-components/ChatTemplateStatusRow.tsx'
import { CustomArgsPanel } from './render/02-components/CustomArgsPanel.tsx'
import { DepsPanel } from './render/02-components/DepsPanel.tsx'
import { EnginePlatformSection } from './render/02-components/EnginePlatformSection.tsx'
import type { OnValue } from './render/02-components/Field.tsx'
import { FormSections } from './render/02-components/FormSections.tsx'
import { LabeledSelect } from './render/02-components/LabeledSelect.tsx'
import { LogsPanel } from './render/02-components/LogsPanel.tsx'
import { MeasureHint } from './render/02-components/MeasureHint.tsx'
import { Meter } from './render/02-components/Meter.tsx'
import { ModelDirectoryRow } from './render/02-components/ModelDirectoryRow.tsx'
import { ModelStatusRow } from './render/02-components/ModelStatusRow.tsx'
import { ProviderList } from './render/02-components/ProviderList.tsx'
import { StatusNote } from './render/02-components/StatusNote.tsx'
import { useChatTemplateAutoDownload } from './render/02-components/useChatTemplateAutoDownload.ts'
import { useCardStore } from './store/useCardStore.ts'
import type { CardDraft } from './store/types.ts'
import {
  deriveLifecycleControl,
  deriveProviderFormMode,
  type LifecycleControl,
} from './store/derive.ts'
import { repriceAll } from './store/deps.ts'
import { retargetRunLogs } from './store/logs-stream.ts'
import {
  openEntryLogs,
  performDraftLaunch,
  performDraftStop,
  performEntryLaunch,
  performEntryStop,
} from './store/providers.ts'
import {
  performDiscard,
  performDownload,
  performRegister,
  performSave,
  performUnregister,
} from './store/actions.ts'
import { performGetCancel } from './store/deps.ts'
import { downloadTemplate } from './store/template.ts'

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
function renderTitleBarControl(
  control: LifecycleControl,
  onControlClick: () => void,
  onCancel: () => void,
  cancelLabel: string,
): ReactNode {
  if (control.kind === 'phase') {
    const throbber = (
      <ProcessButton
        busy
        label={control.label}
        busyLabel={control.busyLabel}
        variant={control.variant}
        onClick={() => {}}
      />
    )
    return control.warn === true ? (
      <span style={{ color: SUDO_STATE_LABEL_COLOR }}>{throbber}</span>
    ) : (
      throbber
    )
  }
  if (control.kind === 'stop') {
    return renderButton('ghost', { onClick: onControlClick }, control.label)
  }
  if (control.kind === 'logs') {
    return (
      <button
        type="button"
        onClick={onControlClick}
        style={{ color: 'var(--dsw-alias-label-error, #ff3b30)', ...GHOST_BUTTON }}
        aria-label={control.label}
      >
        {control.label}
      </button>
    )
  }
  if (control.kind === 'getting') {
    return (
      <>
        <ProcessButton
          busy={control.busy}
          label={control.label}
          busyLabel={control.busyLabel}
          variant={control.variant}
          onClick={onControlClick}
          disabled={control.disabled}
        />
        {renderProgressStrip(control.progress)}
        {renderButton('ghost', { onClick: onCancel }, cancelLabel)}
      </>
    )
  }
  return (
    <ProcessButton
      busy={control.busy}
      label={control.label}
      busyLabel={control.busyLabel}
      variant={control.variant}
      onClick={onControlClick}
      disabled={control.disabled}
    />
  )
}

/**
 * card builds the browser card component factory. It has the same
 * (react, localeRef, primitives) shape as the placeholder the bootstrap used,
 * so plugin.ts swaps it in 1:1. The returned component calls useCardStore
 * (the only component that does), renders every panel from the store
 * snapshot, and wires every server mutation through a performAction driver.
 */
export function card(
  _react: unknown,
  localeRef: LocaleRef,
  _primitives: PrimitivesModule | null,
): () => ReactNode {
  // The locale pair is created once per mount, so a language switch
  // re-renders the label table and useSyncExternalStore never re-subscribes.
  const { subscribeLocale, readLocale } = localeStores(localeRef)

  return function Card(): ReactNode {
    const store = useCardStore()
    const state = store.getSnapshot()
    const active = react.useSyncExternalStore(subscribeLocale, readLocale, readLocale)
    const t = labels(active)

    // The latest committed draft, mirrored into a ref so the debounced
    // re-price reads the value the user last typed, not a stale closure.
    const draftRef = react.useRef<CardDraft | null>(null)
    const repriceTimerRef = react.useRef<ReturnType<typeof setTimeout> | null>(null)
    const draft = state.draft
    react.useEffect(() => {
      draftRef.current = draft
    }, [draft])

    // The debounced re-price: a field edit resets the 300 ms timer, and the
    // summary (the meter) and the deps panel re-fetch only after typing
    // pauses, so a fast keystroke stream is one round trip, not one per
    // letter. It is the only field-edit side effect.
    const scheduleReprice = (): void => {
      if (repriceTimerRef.current !== null) {
        clearTimeout(repriceTimerRef.current)
      }
      repriceTimerRef.current = setTimeout(() => {
        const latest = draftRef.current
        if (latest === null) {
          return
        }
        void repriceAll(store, { engine: latest.engine, config: latest.config })
      }, 300)
    }

    // The initial load: with no summary and no draft, fetch the read model
    // and the deps panel from the stored config.
    react.useEffect(() => {
      const current = store.getSnapshot()
      if (current.summary === null && current.draft === null) {
        void repriceAll(store)
      }
      return () => {
        if (repriceTimerRef.current !== null) {
          clearTimeout(repriceTimerRef.current)
        }
      }
      // The mount effect runs once; the store binding re-renders on a
      // dispatch, so the load guard reads the live snapshot.
    }, [])

    // The run-log stream's pane target (Q3): the edited provider, else the
    // latest locally started run. An editing switch retargets the single
    // attached stream, and a summary ack refreshes the page-refresh mount's
    // catch-up guess. The pane's own mount effect drives the attach; this
    // only keeps the target current.
    react.useEffect(() => {
      retargetRunLogs(store)
    }, [state.ui.editingProviderId, state.summary])

    // The chat-template auto-download: fires once when the summary reports an
    // absent template the CLI can pull.
    useChatTemplateAutoDownload(store)

    // The field-edit callbacks. onValue updates the draft config and schedules
    // the debounced re-price; onEngine resets the config for a new engine;
    // onModelDirectory auto-fills the first default model; onPlatform edits
    // the per-engine platform entry (no re-price: the platform drives the
    // deploy step only).
    const onValue: OnValue = (key, value) => {
      const current = store.getSnapshot()
      const currentDraft = current.draft
      if (currentDraft === null) {
        return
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
      })
      scheduleReprice()
    }
    const onEngine = (engine: string): void => {
      const current = store.getSnapshot()
      const currentDraft = current.draft
      if (currentDraft === null) {
        return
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
      })
      scheduleReprice()
    }
    const onModelDirectory = (value: string): void => {
      const trimmed = value === undefined || value === null ? '' : String(value).trim()
      onValue('modelDirectory', trimmed === '' ? undefined : trimmed)
      const current = store.getSnapshot()
      const currentModel =
        current.draft !== null && typeof current.draft.config.model === 'string'
          ? current.draft.config.model
          : ''
      const firstDefault = (current.summary?.modelDefaults ?? [])[0]
      if (
        trimmed !== '' &&
        !/\s/.test(trimmed) &&
        currentModel === '' &&
        firstDefault !== undefined
      ) {
        onValue('model', firstDefault.id)
      }
    }
    const onPlatform = (field: string, value: string | undefined): void => {
      const current = store.getSnapshot()
      const currentDraft = current.draft
      if (currentDraft === null) {
        return
      }
      const enginePlatform = {
        ...(currentDraft.platform?.[currentDraft.engine] ?? {}),
        [field]: value,
      }
      const platform = { ...(currentDraft.platform ?? {}), [currentDraft.engine]: enginePlatform }
      store.dispatch({
        type: 'draft/edit',
        // Spread the whole draft (the onValue rule): the rebuilt literal
        // used to drop the Auto Rebuild checkbox on every platform edit.
        draft: {
          ...currentDraft,
          platform,
        },
      })
    }

    // The title-bar control's click: route to the owning action (the provider
    // entry's machine, or the draft's action cells) per the derivation.
    const editingId = state.ui.editingProviderId
    const editedProvider =
      editingId !== null
        ? (state.summary?.providers ?? []).find((provider) => provider.id === editingId)
        : undefined
    const control = deriveLifecycleControl(state, t)
    const onControlClick = (): void => {
      if (control.target === 'entry' && editedProvider !== undefined) {
        if (control.action === 'stop') {
          performEntryStop(store, editedProvider)
        } else if (control.action === 'logs') {
          openEntryLogs(store, editedProvider)
        } else if (control.action === 'launch') {
          // The title-bar Launch of an open provider form submits the draft
          // (an unedited draft equals the stored values). The store is read
          // at click time, not the render's state, so the newest edit lands.
          // The launch writes no settings: Save and Discard stay the only
          // persistence paths.
          performEntryLaunch(store, editedProvider, t, store.getSnapshot().draft ?? undefined)
        }
      } else if (control.target === 'draft') {
        if (control.action === 'launch') {
          void performDraftLaunch(store, t)
        } else if (control.action === 'stop') {
          void performDraftStop(store, t)
        }
      }
    }

    // The loading state: with no summary and no draft, the card shows the
    // load line (the note, or the loading label).
    if (state.summary === null && state.draft === null) {
      return (
        <div style={CARD_STYLE}>
          <div>{state.summaryNote !== '' ? state.summaryNote + ' ' + t.retry : t.loading}</div>
        </div>
      )
    }

    const summary = state.summary
    const currentDraft = state.draft
    if (summary === null || currentDraft === null) {
      return (
        <div style={CARD_STYLE}>
          <div>{state.summaryNote !== '' ? state.summaryNote + ' ' + t.retry : t.loading}</div>
        </div>
      )
    }

    const formModel = summary.formModel
    const inlineWarnings = summary.warningsModel?.inline ?? {}
    const banner = summary.warningsModel?.banner
    const providerFormMode = deriveProviderFormMode(state)

    // The engine entry the build-mode and platform rows price.
    const engineEntry = (summary.engines ?? []).find((entry) => entry.id === currentDraft.engine)
    const buildModes: string[] = []
    if (engineEntry?.supports.local) {
      buildModes.push('local')
    }
    if (engineEntry?.supports.docker) {
      buildModes.push('docker')
    }
    const buildMode =
      typeof currentDraft.config.buildMode === 'string'
        ? currentDraft.config.buildMode
        : buildModes[0] ?? 'local'
    const enginePlatform = (currentDraft.platform ?? {})[currentDraft.engine] ?? {}

    // The model value and the model items the Model dropdown offers.
    const modelValue =
      typeof currentDraft.config.model === 'string' ? currentDraft.config.model : ''
    const modelItems = [
      { id: '', label: t.modelAuto },
      ...(summary.modelDefaults ?? []).map((model) => ({ id: model.id, label: model.label })),
      ...(summary.modelFiles ?? []).map((file) => ({ id: file, label: file })),
    ]

    // The download and register cells the form's notes render from.
    const downloadCell = state.actions.download
    const registerCell = state.actions.register
    const unregisterCell = state.actions.unregister
    const launchCell = state.actions.launch
    const stopCell = state.actions.stop

    return (
      <div style={CARD_STYLE}>
        <Keyframes />
        {summary.unsureBanner !== null && summary.unsureBanner !== undefined ? (
          <div
            style={{
              marginBottom: 12,
              padding: 12,
              borderRadius: 8,
              backgroundColor: 'var(--dsw-alias-surface-secondary, rgba(0,0,0,0.04))',
              border: '1px solid var(--dsw-alias-stroke-secondary, rgba(0,0,0,0.08))',
            }}
          >
            <div
              style={{
                fontSize: 12,
                lineHeight: 1.5,
                color: 'var(--dsw-alias-label-primary, rgba(0,0,0,0.8))',
                whiteSpace: 'pre-line',
              }}
            >
              {summary.unsureBanner.message}
            </div>
            {summary.unsureBanner.killCommands.length > 0 ? (
              <textarea
                readOnly
                value={summary.unsureBanner.killCommands.join('\n')}
                style={{
                  marginTop: 8,
                  width: '100%',
                  minHeight: 48,
                  fontSize: 11,
                  fontFamily: 'var(--dsw-alias-font-mono, monospace)',
                  colorScheme: 'light dark',
                  resize: 'vertical',
                }}
              />
            ) : null}
          </div>
        ) : null}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 14 }}>{t.section}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CircleButton
              active={false}
              title={t.refresh}
              ariaLabel={t.refresh}
              onClick={() => {
                void repriceAll(store)
              }}
            >
              {'↻'}
            </CircleButton>
            <CircleButton
              active={state.ui.help}
              pressed={state.ui.help}
              title={t.helpToggle}
              ariaLabel={t.helpToggle}
              onClick={() => {
                store.dispatch({
                  type: 'ui/patch',
                  patch: { help: !state.ui.help },
                })
                void performSave(store, t)
              }}
            >
              {'?'}
            </CircleButton>
          </div>
        </div>
        <ProviderList store={store} t={t} />
        {providerFormMode !== 'collapsed' ? (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <LabeledSelect
              label={t.engine}
              value={currentDraft.engine}
              selectedLabel={
                (summary.engines ?? []).find((entry) => entry.id === currentDraft.engine)?.label ??
                currentDraft.engine
              }
              items={(summary.engines ?? []).map((engine) => ({
                id: engine.id,
                label: engine.label,
              }))}
              onSelect={(id) => onEngine(id)}
              help={state.ui.help}
              helpText={t.engineHelp}
            />
            {(summary.modelDefaults ?? []).length > 0 || (summary.modelFiles ?? []).length > 0 ? (
              <div>
                <LabeledSelect
                  label={t.model}
                  value={modelValue}
                  selectedLabel={
                    modelItems.find((item) => item.id === modelValue)?.label ?? t.modelAuto
                  }
                  items={modelItems}
                  onSelect={(id) => onValue('model', id === '' ? undefined : id)}
                  help={state.ui.help}
                  helpText={t.modelHelp}
                />
              </div>
            ) : null}
            {buildModes.length > 0 ? (
              <div>
                <LabeledSelect
                  label={t.build}
                  value={buildMode}
                  selectedLabel={
                    buildModes.find((mode) => mode === buildMode) === 'local'
                      ? t.buildLocal
                      : t.buildDocker
                  }
                  items={buildModes.map((mode) => ({
                    id: mode,
                    label: mode === 'local' ? t.buildLocal : t.buildDocker,
                  }))}
                  onSelect={(id) => onValue('buildMode', id)}
                  help={state.ui.help}
                  helpText={t.buildHelp}
                />
              </div>
            ) : null}
            <ModelDirectoryRow
              value={
                typeof currentDraft.config.modelDirectory === 'string'
                  ? currentDraft.config.modelDirectory
                  : ''
              }
              modelDirectory={summary.modelDirectory}
              onDirectory={onModelDirectory}
              help={state.ui.help}
              t={t}
            />
            <ModelStatusRow
              status={summary.modelStatus}
              cell={downloadCell}
              onDownload={() => {
                void performDownload(store, t)
              }}
              t={t}
            />
            {downloadCell.status !== 'idle' && downloadCell.detail !== '' ? (
              <StatusNote
                text={
                  (downloadCell.status === 'ok' ? t.downloaded : t.downloadFailed) +
                  (downloadCell.detail !== t.downloaded && downloadCell.detail !== ''
                    ? ': ' + downloadCell.detail
                    : '')
                }
              />
            ) : null}
            {summary.chatTemplateStatus !== null &&
            summary.chatTemplateStatus !== undefined &&
            !summary.chatTemplateStatus.present
              ? (
                <ChatTemplateStatusRow
                  status={summary.chatTemplateStatus}
                  cell={state.templateActions.download}
                  onDownload={() => {
                    const status = store.getSnapshot().summary?.chatTemplateStatus
                    if (status !== null && status !== undefined) {
                      void downloadTemplate(store, status.repo)
                    }
                  }}
                  t={t}
                />
              )
              : null}
            <EnginePlatformSection
              enginePlatform={enginePlatform}
              engineEntry={engineEntry}
              buildMode={buildMode}
              onPlatform={onPlatform}
              help={state.ui.help}
              t={t}
            />
            <FormSections
              formModel={formModel}
              currentDraft={currentDraft}
              onValue={onValue}
              inlineWarnings={inlineWarnings}
              help={state.ui.help}
              t={t}
            />
            {banner?.visible ? (
              <div
                style={WARNING_BANNER_STYLE(
                  banner.level === 'error' ? 'red' : banner.level === 'warn' ? 'amber' : 'neutral',
                )}
              >
                <div style={{ fontWeight: 600, marginBottom: 4 }}>
                  {banner.count +
                    ' ' +
                    (banner.count === 1 ? t.guidelineOne : t.guidelineMany) +
                    ' ' +
                    t.fired}
                </div>
                {banner.warnings.map((warning) => (
                  <div key={warning.id}>{warning.message}</div>
                ))}
              </div>
            ) : null}
            <Meter meter={summary.meterModel} t={t} />
            <MeasureHint
              source={summary.meterModel.source}
              hasModels={(summary.models ?? []).length > 0}
              hasModel={Boolean(currentDraft.config.model)}
              t={t}
            />
            {summary.verdict && (summary.verdict.status === 'over' || summary.verdict.status === 'tight') ? (
              <div style={BANNER_STYLE(summary.verdict.status)}>
                {(summary.verdict.status === 'over' ? t.over : t.tight) +
                  ': ' +
                  summary.verdict.detail}
              </div>
            ) : null}
            <CustomArgsPanel store={store} t={t} />
            <DepsPanel store={store} t={t} />
            <LogsPanel store={store} t={t} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              {renderTitleBarControl(
                control,
                onControlClick,
                () => performGetCancel(store),
                t.cancel,
              )}
              {renderCheckbox({
                checked: currentDraft.autoRebuild ?? false,
                onChange: (next) => {
                  // The checkbox rides the draft (TASK-007 owns its tests):
                  // it persists with the provider on the next Save.
                  store.dispatch({
                    type: 'draft/edit',
                    draft: { ...currentDraft, autoRebuild: next },
                  })
                },
                label: t.autoRebuild,
              })}
            </div>
            {launchCell.status === 'error' && launchCell.detail !== '' ? (
              <StatusNote
                text={launchCell.detail === 'timeout' ? t.launchFailed : launchCell.detail}
              />
            ) : null}
            {stopCell.status === 'error' && stopCell.detail !== '' ? (
              <StatusNote text={stopCell.detail === 'timeout' ? t.stopFailed : stopCell.detail} />
            ) : null}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              {renderButton(
                'ghost',
                {
                  onClick: () => {
                    void performRegister(store, t)
                  },
                  disabled: registerCell.status === 'pending' || state.dirty,
                },
                t.register,
              )}
              {renderCheckbox({
                checked: state.ui.agentDefault,
                onChange: (next) => {
                  store.dispatch({ type: 'ui/patch', patch: { agentDefault: next } })
                },
                label: t.registerDefault,
              })}
              {summary.registered === true
                ? renderButton(
                    'ghost',
                    {
                      onClick: () => {
                        void performUnregister(store, t)
                      },
                      disabled: unregisterCell.status === 'pending',
                    },
                    t.unregister,
                  )
                : null}
            </div>
            {state.dirty && state.ui.help ? <HelpRow text={t.registerNeedsSave} /> : null}
            {registerCell.status !== 'idle' && registerCell.detail !== '' ? (
              <StatusNote
                text={
                  registerCell.status === 'ok'
                    ? registerCell.detail
                    : t.registerFailed +
                      (registerCell.detail !== 'timeout' ? ': ' + registerCell.detail : '')
                }
              />
            ) : null}
          </div>
        ) : null}
        <div style={FOOTER_STYLE}>
          {renderButton(
            'ghost',
            {
              onClick: () => {
                performDiscard(store)
              },
            },
            t.discard,
          )}
          {renderButton(
            'primary',
            {
              onClick: () => {
                void performSave(store, t)
              },
              disabled: state.actions.save.status === 'pending',
            },
            state.actions.save.status === 'pending' ? t.saving : t.save,
          )}
        </div>
        {state.summaryNote !== '' ? <div style={{ fontSize: 12 }}>{state.summaryNote}</div> : null}
      </div>
    )
  }
}

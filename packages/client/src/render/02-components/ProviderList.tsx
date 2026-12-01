/**
 * The provider list: the saved provider entries the summary carries, each a
 * collapsed card with a status dot (green running, red stopped, yellow
 * unsure), an "Engine: Model" title, and Edit / Delete / Launch controls. The
 * "New provider" control sits after the list: a clickable button while a new
 * provider can be started, plain text while the form is already in new mode.
 *
 * The list is a pure draw of the store: the provider rows read the summary's
 * entries, the per-entry Launch button reads the entry's launch machine
 * (state.launch[provider.id]), and the edit / cancel / new / delete / launch /
 * stop / Logs controls ride the store/providers.ts drivers. Each row owns its
 * entry's timer handle and cancels it on unmount, so a settled or abandoned
 * launch or stop never keeps re-fetching the summary.
 * @module dsh-plugin-local-infer/client/render/02-components/ProviderList
 */

import type { CSSProperties, ReactNode } from 'react'
import type {
  LocalInferSummary,
  ProviderSummaryEntry,
} from 'dsh-plugin-local-infer/ui'
import {
  GHOST_BUTTON,
  SUDO_STATE_LABEL_COLOR,
  TOKEN_LABEL_ERROR,
} from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import type { GetProgressState } from '../../store/progress.ts'
import {
  PROGRESS_READOUT_SEPARATOR,
  deriveProviderFormMode,
  formatProgressReadout,
  isGettingInFlight,
  phaseLabelFor,
} from '../../store/derive.ts'
import {
  cancelProvider,
  deleteProvider,
  editProvider,
  newProvider,
  openEntryLogs,
  performEntryLaunch,
  performEntryStop,
  type EntryTimerHandle,
} from '../../store/providers.ts'
import type { CardStore } from '../../store/sync.ts'
import { renderButton } from '../01-atoms/Button.tsx'
import { ProcessButton } from '../01-atoms/ProcessButton.tsx'
import { renderStateDot, type StateDotState } from '../01-atoms/StateDot.tsx'
import { react } from '../react.ts'

// The provider status dot's semantic states (the DSH StateDot contract): a
// running engine is done (green), a stopped one is an error (red), an unsure
// one asks attention (amber).
const STATUS_TO_DOT: Record<string, StateDotState> = {
  running: 'done',
  stopped: 'error',
  unsure: 'warning',
}

// The list column: entries stacked at the 6px row gap, opened by the card's
// 8px section rhythm.
const PROVIDER_LIST_STYLE: CSSProperties = {
  marginTop: 8,
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
}

// The plain-text "New provider" label the control falls back to while the
// form is already in new mode. Its fallback (rgba(127,127,127,0.8)) is the
// tertiary label value spelled on the secondary token name; the value
// renders as it always has and TASK-022 owns the reconciliation.
const NEW_PROVIDER_LABEL_STYLE: CSSProperties = {
  fontSize: 12,
  color: 'var(--dsw-alias-label-secondary, rgba(127,127,127,0.8))',
}

// One provider entry: the bordered card row the dot, title, and controls
// sit in. The hairline is the same literal LogsPanel reads; the radius is a
// bare 6. TASK-015 owns the shared hairline and radius-token decisions.
const ENTRY_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 8px',
  border: '1px solid rgba(127,127,127,0.25)',
  borderRadius: 6,
}

// The entry title: one line, ellipsized; the full text rides the span's
// title and aria-label attributes.
const ENTRY_TITLE_STYLE: CSSProperties = {
  flex: 1,
  minWidth: 0,
  fontSize: 12,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

// The per-entry action row's Logs control: the ghost button painted with the
// error label token (the spread keeps the ghost's own color read, exactly as
// the inline spelling it replaces did).
const ENTRY_LOGS_BUTTON_STYLE: CSSProperties = {
  color: TOKEN_LABEL_ERROR,
  ...GHOST_BUTTON,
}

// The owner/repo short name the provider title bar renders when an entry
// names a fork (the git repo that overrides the engine default upstream). It
// accepts a protocol URL (https://github.com/owner/repo), an scp-style
// git@host:owner/repo reference, and an already-short owner/repo form,
// stripping a trailing .git. It returns undefined when no repo name is
// present, so the title bar falls back to the engine label.
function repoShortName(ref: unknown): string | undefined {
  if (typeof ref !== 'string' || ref.trim() === '') {
    return undefined
  }
  const value = ref.trim()
  const isUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
  let normalized = value
  if (isUrl) {
    // Drop the scheme and the host segment, leaving owner/repo.
    normalized = normalized
      .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
      .replace(/^[^/]+\//, '')
  } else {
    const colon = value.indexOf(':')
    const slash = value.indexOf('/')
    // An scp-style git@host:owner/repo reference: drop the host prefix.
    if (colon !== -1 && (slash === -1 || colon < slash)) {
      normalized = value.slice(colon + 1)
    }
  }
  const segments = normalized.split('/').filter((part) => part !== '')
  if (segments.length === 0) {
    return undefined
  }
  const last = segments[segments.length - 1]
  if (last === undefined) {
    return undefined
  }
  const repo = last.replace(/\.git$/, '')
  if (repo === '') {
    return undefined
  }
  const owner = segments.length > 1 ? segments[segments.length - 2] : undefined
  return owner !== undefined ? owner + '/' + repo : repo
}

export interface ProviderListProps {
  store: CardStore
  t: TextTable
}

/**
 * ProviderList renders the saved provider entries: each a collapsed card with
 * a status dot, an "Engine: Model" title, and Edit / Delete / Launch
 * controls. The list renders nothing while there are no entries (the form
 * below, forced into new mode, is the entry point). The "New provider"
 * control sits after the rows.
 */
export function ProviderList(props: ProviderListProps): ReactNode {
  const { store, t } = props
  const state = store.getSnapshot()
  const providers = state.summary?.providers ?? []
  if (providers.length === 0) {
    return null
  }
  const engines = state.summary?.engines ?? []
  const editingId = state.ui.editingProviderId
  const deletingId = state.ui.deletingProviderId
  return (
    <div style={PROVIDER_LIST_STYLE}>
      {providers.map((provider) => (
        <ProviderRow
          key={provider.id}
          store={store}
          provider={provider}
          t={t}
          engines={engines}
          editingId={editingId}
          deletingId={deletingId}
        />
      ))}
      <NewProviderControl store={store} t={t} />
    </div>
  )
}

// The "New provider" control that sits after the provider entries. It is a
// clickable button while a new provider can be started (entries exist and the
// form is not already in new-provider mode); it is plain text with no button
// styling while the form is in new-provider mode, since the form is already
// there to enter one.
export function NewProviderControl(props: { store: CardStore; t: TextTable }): ReactNode {
  const { store, t } = props
  const state = store.getSnapshot()
  const clickable =
    (state.summary?.providers.length ?? 0) > 0 &&
    deriveProviderFormMode(state) !== 'new'
  if (clickable) {
    return renderButton('ghost', { onClick: () => newProvider(store) }, t.newProvider)
  }
  return <span style={NEW_PROVIDER_LABEL_STYLE}>{t.newProvider}</span>
}

export interface ProviderRowProps {
  store: CardStore
  provider: ProviderSummaryEntry
  t: TextTable
  engines: LocalInferSummary['engines']
  editingId: string | null
  deletingId: string | null
}

// providerRowTitle builds the row's title: the "Engine: Model (status)" line,
// the getting readout appended while a Get run is in flight for the row's
// provider (the live progress state when one has landed), and the fork's
// owner/repo in place of the engine label when the entry names a fork.
function providerRowTitle(
  provider: ProviderSummaryEntry,
  t: TextTable,
  engines: LocalInferSummary['engines'],
  getting: boolean,
  progress: GetProgressState | null,
): string {
  const engineLabel =
    engines.find((engine) => engine.id === provider.engine)?.label ?? provider.engine
  // The title bar renders the fork's owner/repo when the entry names a fork,
  // so a forked engine reads as its repo (Ninfer/ninfer-all) rather than the
  // engine label (NInfer). No fork, or an unparseable one, keeps the label.
  const forkName = repoShortName(provider.platform?.engineFork)
  const titleLabel = forkName !== undefined ? forkName : engineLabel
  const modelLabel = provider.model !== '' ? provider.model : t.modelAuto
  if (getting) {
    // The getting readout: the title reads the getting status, and the live
    // progress state (when one has landed) appends the download readout.
    const readout =
      progress !== null ? PROGRESS_READOUT_SEPARATOR + formatProgressReadout(progress, t) : ''
    return titleLabel + ': ' + modelLabel + ' (' + t.gettingReadout + ')' + readout
  }
  const statusLabels: Record<string, string> = {
    running: t.statusRunning,
    stopped: t.statusStopped,
    unsure: t.statusUnsure,
  }
  const statusLabel = statusLabels[provider.status] ?? provider.status
  return titleLabel + ': ' + modelLabel + ' (' + statusLabel + ')'
}

// One provider entry: the status dot, the "Engine: Model (status)" title, the
// Edit (or Cancel, while the entry is the one being edited) and Delete
// controls, and the per-entry Launch control. The row owns the entry's timer
// handle and cancels it on unmount, so a settled or abandoned launch or stop
// never keeps re-fetching the summary.
export function ProviderRow(props: ProviderRowProps): ReactNode {
  const { store, provider, t, engines, editingId, deletingId } = props
  const handleRef = react.useRef<EntryTimerHandle | null>(null)
  react.useEffect(
    () => () => {
      handleRef.current?.cancel()
    },
    [],
  )
  const state = store.getSnapshot()
  // A Get run in flight for this row's provider (the one being edited): the
  // shared in-flight read (the get cell pending, or the in-flight registry
  // true after the idle cap settled the cell). The row swaps its status dot
  // to the ongoing spinner and appends the live download readout to the
  // title.
  const getting = editingId === provider.id && isGettingInFlight(state)
  const title = providerRowTitle(provider, t, engines, getting, state.ui.getProgress)
  // The status dot: the ongoing spinner while a Get is in flight, the
  // status-mapped dot otherwise.
  const dotState = getting ? 'ongoing' : (STATUS_TO_DOT[provider.status] ?? 'idle')
  return (
    <div style={ENTRY_ROW_STYLE}>
      {renderStateDot(dotState)}
      <span style={ENTRY_TITLE_STYLE} title={title} aria-label={title}>
        {title}
      </span>
      {editingId === provider.id
        ? renderButton('ghost', { onClick: () => cancelProvider(store, provider.id) }, t.cancel)
        : renderButton('ghost', { onClick: () => editProvider(store, provider) }, t.edit)}
      {renderButton(
        'ghost',
        {
          onClick: () => {
            void deleteProvider(store, provider.id)
          },
          disabled: deletingId === provider.id,
        },
        t.delete,
      )}
      <EntryLaunchButton store={store} provider={provider} t={t} handleRef={handleRef} />
    </div>
  )
}

export interface EntryLaunchButtonProps {
  store: CardStore
  provider: ProviderSummaryEntry
  t: TextTable
  handleRef: { current: EntryTimerHandle | null }
}

// The per-entry Launch control: a card entry's own lifecycle button, shown
// alongside its Edit and Delete controls. Idle reads as a Launch button that
// starts the entry's engine; a rebuild in flight shows a disabled control with
// the spinner and the phase label (Prereqs, Downloading, Building, Launching);
// a sudo wait reads as a "Sudo needed" throbber painted in the warning token
// color (the title-bar control's sudo branch shares the derivation); a failed
// or stop-timed-out machine reads as a red Logs control that opens the entry
// for editing (it prices before the status-dot Stop, matching the title-bar
// control); a healthy engine reads as an enabled Stop. The control reads the
// entry's launch machine (the only lifecycle source), so it always agrees with
// the title-bar control.
export function EntryLaunchButton(props: EntryLaunchButtonProps): ReactNode {
  const { store, provider, t, handleRef } = props
  const state = store.getSnapshot()
  const status = state.launch[provider.id]?.status ?? 'idle'
  // A rebuild phase, the model fetch (a busy throbber that reads as in
  // progress, not a failure: the summary ack's summaryStatus fold settles
  // it as the provider status resolves), a sudo wait, or a stop in
  // flight: a disabled control with the
  // spinner and the phase label, so the button reads the step that is
  // actually running. The shared phaseLabelFor lookup (the title-bar
  // control's source) reads as undefined for a non-phase status, and the
  // control falls through to the Stop / Logs / Launch branches. The sudo
  // throbber is wrapped in the warning-token color: the busy button reads
  // color: 'inherit', so the wrapper paints the label text (the throbber
  // keeps its own token colors).
  const phaseLabel = phaseLabelFor(status, t)
  if (phaseLabel !== undefined) {
    const throbber = (
      <ProcessButton
        busy
        label={phaseLabel}
        busyLabel={phaseLabel}
        variant="ghost"
        onClick={() => {}}
      />
    )
    return status === 'sudo' ? (
      <span style={{ color: SUDO_STATE_LABEL_COLOR }}>{throbber}</span>
    ) : (
      throbber
    )
  }
  if (status === 'failed') {
    // A launch (or a stop) that failed or timed out: a red Logs control that
    // opens the entry for editing and resets the machine, so the control
    // reads as Launch again (a launch failure) or Stop (a stop timeout, whose
    // cause-aware reset keeps a still-up engine on Stop). It prices before
    // the summary-status branch: the machine owns the failed read (the
    // title-bar control shows the same red Logs for it), and the Stop the
    // green dot would otherwise keep is a no-op from a failed machine.
    return (
      <button
        type="button"
        onClick={() => {
          openEntryLogs(store, provider)
        }}
        style={ENTRY_LOGS_BUTTON_STYLE}
        aria-label={t.entryLogs}
      >
        {t.entryLogs}
      </button>
    )
  }
  // The Stop control reads from the provider status dot, not just the
  // per-entry launch state: the launch state is lost when the user navigates
  // away from the plugin page and back, so a running engine (a green dot) must
  // keep the control as Stop, not reset to Launch.
  if (status === 'running' || provider.status === 'running') {
    return renderButton(
      'ghost',
      {
        onClick: () => {
          handleRef.current = performEntryStop(store, provider)
        },
      },
      t.entryStop,
    )
  }
  // Idle: a plain Launch control that starts the entry's own engine.
  return renderButton(
    'ghost',
    {
      onClick: () => {
        handleRef.current = performEntryLaunch(store, provider, t)
      },
    },
    t.entryLaunch,
  )
}

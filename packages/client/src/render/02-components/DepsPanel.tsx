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

import type { CSSProperties, ReactNode } from 'react'
import { SECTION_STYLE, TOKEN_FONT_MONO, TOKEN_STROKE } from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import {
  copyInstallString,
  performAllowRun,
  performGet,
  performGetCancel,
  performInstall,
} from '../../store/deps.ts'
import { isGettingInFlight } from '../../store/derive.ts'
import type { CardStore } from '../../store/sync.ts'
import { renderButton } from '../01-atoms/Button.tsx'
import { renderCheckbox } from '../01-atoms/Checkbox.tsx'
import { renderStateDot, type StateDotState } from '../01-atoms/StateDot.tsx'
import { ProcessButton } from '../01-atoms/ProcessButton.tsx'
import { react } from '../react.ts'

// One dep row: its state dot, id, and purpose at the baseline.
const DEPS_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: 6,
  fontSize: 12,
  marginTop: 2,
}

// The install block is a copy/paste target, so it gets a monospace pre with
// its own copy button.
const INSTALL_BLOCK_STYLE: CSSProperties = {
  margin: '8px 0',
  padding: 8,
  borderRadius: 6,
  background: 'var(--dsw-alias-background-tertiary, rgba(128,128,128,0.08))',
  border: '1px solid ' + TOKEN_STROKE,
  fontSize: 11,
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
  fontFamily: TOKEN_FONT_MONO,
}

// stateForStatus maps a dep's status onto the DSH state-dot semantics the
// inventory cards use: a satisfied dep is done, a missing one asks
// attention, a failed one is an error, and an install in flight is the
// ongoing spinner.
const STATE_FOR_STATUS: Record<string, StateDotState> = {
  satisfied: 'done',
  missing: 'warning',
  failed: 'error',
  installing: 'ongoing',
}

export interface DepsPanelProps {
  store: CardStore
  t: TextTable
}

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
export function DepsPanel(props: DepsPanelProps): ReactNode {
  const { store, t } = props
  const state = store.getSnapshot()
  const deps = state.deps
  if (deps === null) {
    return null
  }
  const installCell = state.actions.install
  const getCell = state.actions.get
  // The deps note line: a failed install cell reads as the route's own
  // message (or the timeout marker), the way the hand-written card's
  // catch path overwrote the note; else the install ack's result note (the
  // satisfied line, or the unsatisfied dep list).
  const note = installCell.status === 'error' ? installCell.detail : state.notes.deps
  const rows = deps.deps.map((dep) => (
    <div key={dep.id} style={DEPS_ROW_STYLE}>
      {renderStateDot(STATE_FOR_STATUS[dep.status] ?? 'idle')}
      <span style={{ fontWeight: 600 }}>{dep.id}</span>
      <span
        style={{
          color: 'var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))',
        }}
      >
        // The sudo hint is a Linux/macOS concept; a winget (Windows) host
        // installs without elevation, so the hint is suppressed there.
        {dep.purpose + (dep.requiresSudo && deps.packageManager !== 'winget' ? ' (sudo)' : '')}
      </span>
    </div>
  ))
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <div style={SECTION_STYLE}>{t.depsTitle}</div>
        {deps.packageManager === null ? (
          <span
            style={{
              fontSize: 11,
              color: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
            }}
          >
            {t.pmUnknown}
          </span>
        ) : null}
      </div>
      {deps.deps.length > 0 ? (
        <div>{rows}</div>
      ) : (
        <div style={{ fontSize: 12, opacity: 0.7, marginTop: 4 }}>{t.depsNone}</div>
      )}
      {deps.installString !== '' ? (
        <div>
          <pre style={INSTALL_BLOCK_STYLE}>{deps.installString}</pre>
          {renderButton(
            'ghost',
            {
              onClick: () => copyInstallString(store, t),
            },
            state.notes.copy !== '' ? state.notes.copy : t.copy,
          )}
        </div>
      ) : null}
      {deps.chatTemplate !== undefined ? (
        <div style={{ marginTop: 8 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))',
            }}
          >
            {t.templateAbsent}
          </div>
          <div style={{ fontSize: 12, marginTop: 4 }}>{t.templateInstructions}</div>
          <pre style={INSTALL_BLOCK_STYLE}>{deps.chatTemplate.downloadCommand}</pre>
        </div>
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
        {renderCheckbox({
          checked: deps.runAllowed === true,
          onChange: (checked) => {
            void performAllowRun(store, checked)
          },
          label: t.allowRun,
        })}
        {deps.runAllowed && !deps.allSatisfied ? (
          <ProcessButton
            busy={installCell.status === 'pending'}
            label={'▶ ' + t.run}
            busyLabel={t.installing}
            variant="ghost"
            onClick={() => {
              void performInstall(store, t)
            }}
          />
        ) : null}
        <ProcessButton
          busy={getCell.status === 'pending'}
          label={t.get}
          busyLabel={t.getting}
          variant="primary"
          onClick={() => {
            void performGet(store, t)
          }}
          disabled={!deps.allSatisfied}
        />
        {/* The ghost Cancel (the performGetCancel driver) shows only while a
            Get run is in flight (the isGettingInFlight detection the
            'getting' title-bar branch shares), so a settled run reads as the
            gate alone. */}
        {isGettingInFlight(state)
          ? renderButton('ghost', { onClick: () => performGetCancel(store) }, t.cancel)
          : null}
      </div>
      {note !== '' ? (
        <div
          style={{
            fontSize: 12,
            marginTop: 4,
            color: 'var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))',
          }}
        >
          {note}
        </div>
      ) : null}
    </div>
  )
}

/**
 * RegisterRow is the register block under the form: the Register button (the
 * dirty gate keeps it disabled until Save, the help row explains the gate),
 * the agent-default checkbox, and the Unregister button while the model is
 * registered; the register cell's detail line closes the block.
 * @module dsh-plugin-local-infer/client/render/02-components/RegisterRow
 */

import type { CSSProperties, ReactNode } from 'react'
import type { TextTable } from '../../text.ts'
import { ACTION_TIMEOUT_DETAIL } from '../../store/reducer.ts'
import type { ActionState } from '../../store/types.ts'
import { react } from '../react.ts'
import { renderButton } from '../01-atoms/Button.tsx'
import { renderCheckbox } from '../01-atoms/Checkbox.tsx'
import { HelpRow } from '../01-atoms/HelpRow.tsx'
import { StatusNote } from './StatusNote.tsx'

// The register row: the three controls in a line, 8 px under the block
// above.
const REGISTER_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginTop: 8,
}

export interface RegisterRowProps {
  // The store's register cell: pending disables the button and lands the
  // detail line.
  registerCell: ActionState
  // The store's unregister cell: pending disables the Unregister button.
  unregisterCell: ActionState
  // The form's dirty flag: unsaved edits gate Register (the help row
  // explains why).
  dirty: boolean
  // The stored help toggle: the register gate's help row shows only while
  // it is on, beside the controls row it explains.
  help: boolean
  // The stored agent-default toggle: the checkbox rides the ui state.
  agentDefault: boolean
  // Whether the current config is registered: only then shows Unregister.
  registered: boolean
  // The register driver: the card's performRegister call.
  onRegister: () => void
  // The unregister driver: the card's performUnregister call.
  onUnregister: () => void
  // The agent-default toggle: the ui/patch dispatch.
  onAgentDefaultChange: (next: boolean) => void
  t: TextTable
}

/** RegisterRow renders the register, agent-default, and unregister row. */
export function RegisterRow(props: RegisterRowProps): ReactNode {
  const {
    registerCell,
    unregisterCell,
    dirty,
    help,
    agentDefault,
    registered,
    onRegister,
    onUnregister,
    onAgentDefaultChange,
    t,
  } = props
  return (
    <>
      <div style={REGISTER_ROW_STYLE}>
        {renderButton(
          'ghost',
          {
            onClick: onRegister,
            disabled: registerCell.status === 'pending' || dirty,
          },
          t.register,
        )}
        {renderCheckbox({
          checked: agentDefault,
          onChange: onAgentDefaultChange,
          label: t.registerDefault,
        })}
        {registered === true
          ? renderButton(
              'ghost',
              {
                onClick: onUnregister,
                disabled: unregisterCell.status === 'pending',
              },
              t.unregister,
            )
          : null}
      </div>
      {dirty && help ? <HelpRow text={t.registerNeedsSave} /> : null}
      {/* The cell detail is the whole localized line (performRegister
          composes it, the way the launch driver does): the note only
          replaces the neutral timeout marker, the launch/stop rule. */}
      {registerCell.status !== 'idle' && registerCell.detail !== '' ? (
        <StatusNote
          text={
            registerCell.detail === ACTION_TIMEOUT_DETAIL ? t.registerFailed : registerCell.detail
          }
        />
      ) : null}
    </>
  )
}

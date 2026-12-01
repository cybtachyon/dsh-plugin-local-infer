/**
 * LifecycleControl is the title-bar Launch/Stop control: it renders the
 * lifecycle spec deriveLifecycleControl derived, as a JSX element so the
 * card's hook order never varies with the phase (the invariant that keeps a
 * re-price from throwing React's hook checks).
 * @module dsh-plugin-local-infer/client/render/02-components/LifecycleControl
 */

import type { ReactNode } from 'react'
import { GHOST_BUTTON, SUDO_STATE_LABEL_COLOR } from '../00-global/tokens.ts'
import { type LifecycleControl } from '../../store/derive.ts'
import { react } from '../react.ts'
import { renderButton } from '../01-atoms/Button.tsx'
import { ProcessButton } from '../01-atoms/ProcessButton.tsx'
import { renderProgressStrip } from '../01-atoms/ProgressStrip.tsx'

// LifecycleControl renders the title-bar control from the lifecycle spec:
// the phase throbber (no click), the ghost Stop, the red Logs, the getting
// throbber with the progress strip and the ghost Cancel, and the draft
// Launch/Stop. The 'getting' branch renders the throbber and the thin
// progress strip as one flex row: the readout button on the left, the strip
// stretching the remaining width, and the ghost Cancel (the performGetCancel
// driver) after the strip. A null progress renders no strip (the readout
// alone carries the branch). A warn phase (the sudo wait) wraps its throbber
// in the warning-token color: the busy button reads color: 'inherit', so the
// wrapper paints the label text (the throbber keeps its own token colors).
export interface LifecycleControlProps {
  // The title-bar control spec (deriveLifecycleControl's output).
  control: LifecycleControl
  // The control click: the card routes it to the owning action.
  onControlClick: () => void
  // The Cancel driver: the card's performGetCancel call.
  onCancel: () => void
  // The Cancel button label (t.cancel).
  cancelLabel: string
}

/** LifecycleControl renders one title-bar control for its lifecycle spec. */
export function LifecycleControl(props: LifecycleControlProps): ReactNode {
  const { control, onControlClick, onCancel, cancelLabel } = props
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
    // The red Logs control. The spread order is a known defect:
    // GHOST_BUTTON's color: 'inherit' lands after the error color, so the
    // intended error paint never wins. ProviderList's entry Logs button
    // carries the same spelling. The paint decision (and folding the
    // hand-written label-error token into TOKEN_LABEL_ERROR) stays with
    // TASK-022; today's rendered color is preserved verbatim.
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

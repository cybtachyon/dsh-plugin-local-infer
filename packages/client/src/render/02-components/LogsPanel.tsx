/**
 * The Logs section: the last run's captured output in a read-only textarea,
 * the log-file location the launch writes to, the diagonal chevron drag
 * handle that resizes the textarea, the five Get step chips (deps /
 * clone / build / model / template) that head the pane while a provider
 * process run is live, and the compact Cancel pill (the performGetCancel
 * driver) that heads the pane beside the chips over the same live state.
 *
 * The pane state lives in the store (ui.logs: the live run-log buffer, the
 * chevron-resized height, and the auto-scroll mode), so the section keeps no
 * pane state of its own. The displayed text is the deriveDisplayedLogs
 * projection (the live buffer while one is in place, else the summary's
 * lastLogs), and the auto-scroll effect pins the view to the bottom while the
 * mode is fresh or scrolling; a manual scroll up parks the mode at manual, so
 * content updates leave the view where the user put it. The chevron drag
 * clamps the height to the 96-480 px readable range. The pane's mount
 * registers the live run-log stream with the store module: mounted, the pane
 * target's stream attaches for the catch-up read; unmounted, it detaches.
 * @module dsh-plugin-local-infer/client/render/02-components/LogsPanel
 */

import type { CSSProperties, ReactNode } from 'react'
import {
  COMPACT_RADIUS,
  INPUT_STYLE,
  LABEL_STYLE,
  ROW_STYLE,
  TOKEN_FONT_MONO,
  TOKEN_LABEL_TERTIARY,
  TOKEN_STROKE,
} from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import { deriveDisplayedLogs, isLiveRunInFlight } from '../../store/derive.ts'
import { performGetCancel } from '../../store/deps.ts'
import { setLogsPaneMounted } from '../../store/logs-stream.ts'
import { deriveGetStepTones, type StepTone } from '../../store/progress.ts'
import type { CardStore } from '../../store/sync.ts'
import type { LogsPaneState } from '../../store/types.ts'
import { renderPill } from '../01-atoms/Pill.tsx'
import { renderTag } from '../01-atoms/Tag.tsx'
import { renderTextShimmer } from '../01-atoms/TextShimmer.tsx'
import { getPrimitivesModule } from '../primitives-seam.ts'
import { react } from '../react.ts'

// The in-flight chevron drag: the pointer's starting Y and the height it
// started from, so a move computes the new height from a stable base instead
// of a stale render closure.
interface LogsDrag {
  startClientY: number
  startHeight: number
}

// The readable height range the chevron drag clamps to, in px.
const LOGS_MIN_HEIGHT = 96
const LOGS_MAX_HEIGHT = 480

// The scroll-to-bottom tolerance in px: it absorbs sub-pixel rounding at the
// end of the scroll range, so the view reads as at the bottom.
const LOGS_BOTTOM_TOLERANCE = 4

// The step chip row: the five Get step chips (deps / clone / build / model /
// template) that sit above the textarea while a Get run is in flight, wrapping
// to a second line on a narrow card.
const STEP_CHIPS_ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
  marginTop: 6,
  marginBottom: 2,
}

// The pane frame: the positioning parent the resize handle is pinned to.
const LOGS_PANE_STYLE: CSSProperties = {
  position: 'relative',
}

// The read-only log view: a mono pane the drag handle sizes (the height
// rides the store's ui.logs.height, applied at the call site). TASK-022
// folded the last hand-spelled reads here into the vocabulary: the
// TOKEN_STROKE hairline and the TOKEN_FONT_MONO family (the bare monospace
// literal never followed the host's mono token; the log text itself is
// color: 'inherit', so the pane has no label read of its own).
const LOGS_TEXTAREA_STYLE: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  resize: 'none',
  fontFamily: TOKEN_FONT_MONO,
  fontSize: 11,
  padding: 6,
  border: '1px solid ' + TOKEN_STROKE,
  borderRadius: COMPACT_RADIUS,
  color: 'inherit',
  background: 'transparent',
}

// The chevron drag handle: the 16 px square pinned to the pane's bottom-right
// corner, reading the tertiary label color for its glyph.
const LOGS_RESIZE_HANDLE_STYLE: CSSProperties = {
  position: 'absolute',
  bottom: 0,
  right: 0,
  width: 16,
  height: 16,
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'flex-end',
  cursor: 'ns-resize',
  color: TOKEN_LABEL_TERTIARY,
  userSelect: 'none',
  touchAction: 'none',
}

// The chevron glyph wrapper: the rotation to the bottom-right corner, applied
// around the DSH down-chevron icon.
const LOGS_CHEVRON_WRAPPER_STYLE: CSSProperties = {
  display: 'inline-flex',
  transform: 'rotate(-45deg)',
}

export interface LogsPanelProps {
  store: CardStore
  t: TextTable
}

/**
 * LogsPanel renders the Logs section from the store: the read-only textarea
 * (the live run-log buffer while one is in place, else the summary's
 * lastLogs), the auto-scroll (the view pins to the bottom while the mode is
 * fresh or scrolling; a scroll up parks it at manual), the chevron resize
 * drag (clamped to 96-480 px), the log-location field (a ui preference the
 * save route persists, not a synced value), and the five Get step chips
 * (the running step toned info and shimmered, the completed steps success,
 * the not-started steps quiet, and the failed step danger) that head the
 * pane while a provider process run is live.
 */
export function LogsPanel(props: LogsPanelProps): ReactNode {
  const { store, t } = props
  const state = store.getSnapshot()
  const logs = state.ui.logs
  const displayedLogs = deriveDisplayedLogs(state)
  const textareaRef = react.useRef<HTMLTextAreaElement | null>(null)
  const dragRef = react.useRef<LogsDrag | null>(null)

  // The pane's ownership of the live run-log stream: mounting registers the
  // Logs section (the pane target's stream attaches for the catch-up read),
  // and unmounting detaches, so a collapsed form never holds an open NDJSON
  // connection. Declared first so the auto-scroll effect below stays the
  // component's last hook.
  react.useEffect(() => {
    setLogsPaneMounted(store, true)
    return () => {
      setLogsPaneMounted(store, false)
    }
  }, [store])

  // The chip row and the Cancel pill render off the unified live state
  // (isLiveRunInFlight: the Get cell or registry, a driver-started run, or
  // the attached run-log stream), so the pane heads the launch, stop,
  // download, and install processes the way it heads a Get. The chips still
  // need a live buffer: a stored-last-Logs view never re-prices stale step
  // headers, and the step tones price off the displayed text lines (the
  // host's seed line and step headers arrive through the hub stream
  // unchanged). The run's just-settled failed state keeps the chips (the
  // failed step reads as danger until the next summary ack clears the
  // buffer).
  const getFailed = state.actions.get.status === 'error'
  const liveRunActive = isLiveRunInFlight(state)
  const chipsVisible = state.ui.logs.liveLogs !== null && (liveRunActive || getFailed)
  const stepTones: StepTone[] | null = chipsVisible
    ? deriveGetStepTones(displayedLogs, getFailed)
    : null
  const stepLabels = [t.stepDeps, t.stepClone, t.stepBuild, t.stepModel, t.stepTemplate]

  // patchLogs merges a partial LogsPaneState patch into the store's live
  // logs object, so a concurrent edit (a drag while content updates) never
  // clobbers a field the patch does not name.
  const patchLogs = (patch: Partial<LogsPaneState>): void => {
    const current = store.getSnapshot().ui.logs
    store.dispatch({ type: 'ui/patch', patch: { logs: { ...current, ...patch } } })
  }

  // The auto-scroll: while the mode is fresh (the pane just opened) or
  // scrolling, a content update pins the view to the bottom. The first render
  // scrolls and arms scrolling; a manual scroll up parks the mode at manual,
  // so later updates leave the view where the user put it.
  react.useEffect(() => {
    const el = textareaRef.current
    if (el === null) {
      return
    }
    const mode = store.getSnapshot().ui.logs.scrollMode
    if (mode === 'fresh' || mode === 'scrolling') {
      el.scrollTop = el.scrollHeight
      if (mode === 'fresh') {
        patchLogs({ scrollMode: 'scrolling' })
      }
    }
  }, [displayedLogs, logs.scrollMode])

  // The scroll handler: a scroll to the very bottom re-arms auto-scroll
  // (scrolling); any other position parks the mode at manual, so content
  // updates stop moving the view.
  const onLogsScroll = (): void => {
    const el = textareaRef.current
    if (el === null) {
      return
    }
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - LOGS_BOTTOM_TOLERANCE
    patchLogs({ scrollMode: atBottom ? 'scrolling' : 'manual' })
  }

  // The resize handle: a pointerdown on the chevron starts a vertical drag.
  // A move computes the new height from the stable starting base (drag up
  // shrinks the section toward the default height, drag down expands it),
  // clamped to the readable range. The window listeners read the drag base
  // from the ref, so a re-render mid-drag never resets it.
  const onLogsResizeStart = (event: { clientY: number; preventDefault(): void }): void => {
    event.preventDefault()
    dragRef.current = { startClientY: event.clientY, startHeight: logs.height }
    const onMove = (moveEvent: { clientY: number; preventDefault(): void }): void => {
      const drag = dragRef.current
      if (drag === null) {
        return
      }
      moveEvent.preventDefault()
      // Drag down (clientY grows) expands, drag up shrinks, so the delta is
      // the pointer's downward travel.
      const delta = moveEvent.clientY - drag.startClientY
      patchLogs({
        height: Math.max(LOGS_MIN_HEIGHT, Math.min(LOGS_MAX_HEIGHT, drag.startHeight + delta)),
      })
    }
    const onUp = (): void => {
      dragRef.current = null
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // The diagonal resize chevron: a DSH primitives down chevron rotated -45
  // degrees points into the bottom-right corner and reads as a resize handle.
  // A host without the seed keeps the native corner glyph.
  const chevron = getPrimitivesModule()?.IconChevronDownOutlineRegular
  const chevronGlyph =
    typeof chevron === 'function' ? (
      <span style={LOGS_CHEVRON_WRAPPER_STYLE}>
        {react.createElement(chevron, { size: 12 }) as ReactNode}
      </span>
    ) : (
      '\u231F'
    )

  return (
    <div style={{ marginTop: 8 }}>
      <div style={LABEL_STYLE}>{t.logs}</div>
      {stepTones !== null || liveRunActive ? (
        <div style={STEP_CHIPS_ROW_STYLE}>
          {stepTones !== null
            ? stepTones.map((tone, index) => (
                <span key={index}>
                  {renderTag(
                    tone,
                    tone === 'info'
                      ? renderTextShimmer(stepLabels[index]!)
                      : stepLabels[index]!,
                  )}
                </span>
              ))
            : null}
          {liveRunActive
            ? renderPill(t.cancel, { onClick: () => performGetCancel(store) })
            : null}
        </div>
      ) : null}
      <div style={LOGS_PANE_STYLE}>
        <textarea
          ref={textareaRef}
          style={{ ...LOGS_TEXTAREA_STYLE, height: logs.height }}
          value={displayedLogs}
          readOnly
          onScroll={onLogsScroll}
          aria-label={t.logs}
        />
        <div
          style={LOGS_RESIZE_HANDLE_STYLE}
          onPointerDown={onLogsResizeStart}
          role="button"
          aria-label={t.logs + ' ' + t.resize}
        >
          {chevronGlyph}
        </div>
      </div>
      <div style={ROW_STYLE}>
        <label style={LABEL_STYLE}>{t.logLocation}</label>
        <input
          style={INPUT_STYLE}
          value={state.ui.logPath}
          onChange={(event: { target: { value: string } }) => {
            store.dispatch({ type: 'ui/patch', patch: { logPath: event.target.value } })
          }}
        />
      </div>
    </div>
  )
}

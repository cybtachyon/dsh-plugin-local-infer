/**
 * The Orchestrator card: the prompt editor the orchestrator component's
 * configuration page renders.
 *
 * The card owns its own small state (no card store): it loads the model from
 * GET /local-infer/orchestrator on mount, binds the textarea to the local
 * edit (the model's prompt until the first keystroke), and posts the edit to
 * POST /local-infer/orchestrator/save. The save route answers with the fresh
 * model, so the card re-reads prompt and defaultPrompt from one response. An
 * empty saved prompt clears the override back to the shipped prompt.md
 * default (the route's rule), which is what the note under the field says.
 *
 * The bootstrap (plugin.ts) mounts this card only when the orchestrator
 * route exists, which is exactly when the component is enabled; the slot
 * host renders the component with its own props (view, form), which this
 * card ignores: the prompt persists through the orchestrator's own routes,
 * not the host form.
 * @module dsh-plugin-local-infer/client/render/03-layouts/OrchestratorCard
 */

import type { CSSProperties, ReactNode } from 'react'
import {
  TOKEN_FILL_LAYER_1,
  TOKEN_FONT_MONO,
  TOKEN_LABEL_PRIMARY_INHERIT,
  TOKEN_LABEL_SECONDARY,
  TOKEN_LABEL_TERTIARY,
  TOKEN_RADIUS_MD,
  TOKEN_STROKE_L4,
} from '../00-global/tokens.ts'
import { Footer } from '../02-components/Footer.tsx'
import { StatusNote } from '../02-components/StatusNote.tsx'
import { labels } from '../../text.ts'
import { fetchOrchestrator, postOrchestratorSave, type OrchestratorModel } from '../../api/routes.ts'
import { localeStores, type LocaleRef } from '../locale.ts'
import { react } from '../react.ts'
import { CARD_STYLE } from './Card.tsx'

// One settled save note: 'ok' reads the saved label, 'error' the host's own
// message. Any other interaction clears it.
interface SaveNote {
  kind: 'ok' | 'error'
  message: string
}

// The field body: a label above the textarea (the 120px row label would
// float beside a multi-line field).
const FIELD_LABEL_STYLE: CSSProperties = {
  display: 'block',
  color: TOKEN_LABEL_SECONDARY,
  marginBottom: 4,
}

// The prompt textarea keeps its own composite rather than deriving from
// INPUT_STYLE: it is a multiline monospace blob, and INPUT_STYLE's 32px box,
// inherited 14px font, and flex row sizing all fight that shape (the
// deliberate difference the TASK-017 follow-up ruled on). The five field
// token reads (radius, stroke, fill, label, mono) spell the shared
// 00-global constants, so the card's field fills stay token-spelled in one
// place.
const PROMPT_TEXTAREA_STYLE: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  minHeight: 160,
  padding: 8,
  borderRadius: TOKEN_RADIUS_MD,
  border: '0.5px solid ' + TOKEN_STROKE_L4,
  background: TOKEN_FILL_LAYER_1,
  color: TOKEN_LABEL_PRIMARY_INHERIT,
  fontFamily: TOKEN_FONT_MONO,
  fontSize: 12,
  lineHeight: 1.5,
  colorScheme: 'light dark',
  resize: 'vertical',
}

// The quiet note under the field: the restore-the-default rule read in the
// tertiary label.
const NOTE_STYLE: CSSProperties = {
  fontSize: 11,
  lineHeight: 1.4,
  marginTop: 4,
  color: TOKEN_LABEL_TERTIARY,
}

/**
 * orchestratorCard builds the Orchestrator card component. It has the same
 * (react, localeRef) factory shape as the main card(), so the bootstrap
 * resolves the runtime externals once per mount path and hands them in the
 * same way. The Save row is the shared Footer (no discard driver: this
 * card has no stored draft to roll back, the save route answers with the
 * fresh model) and the settled save note is the shared StatusNote.
 */
export function orchestratorCard(
  _react: unknown,
  localeRef: LocaleRef,
): () => ReactNode {
  // The locale pair (the shared localeStores seam) is created once per
  // mount, so useSyncExternalStore does not re-subscribe each render.
  const { subscribeLocale, readLocale } = localeStores(localeRef)

  return function OrchestratorCard(): ReactNode {
    const active = react.useSyncExternalStore(subscribeLocale, readLocale, readLocale)
    const t = labels(active)
    const [model, setModel] = react.useState<OrchestratorModel | null>(null)
    // The load failure the loading branch shows in place of the load line.
    const [loadError, setLoadError] = react.useState('')
    // The textarea's local edit: null until the user types, so the field
    // reads the server model before the first keystroke.
    const [draft, setDraft] = react.useState<string | null>(null)
    const [saving, setSaving] = react.useState(false)
    const [note, setNote] = react.useState<SaveNote | null>(null)

    // The initial load of { prompt, defaultPrompt, saved }.
    react.useEffect(() => {
      fetchOrchestrator().then(setModel, (error: unknown) => {
        setLoadError(String((error as Error)?.message ?? error))
      })
    }, [])

    const value = draft !== null ? draft : (model?.prompt ?? '')
    const onSave = (): void => {
      setSaving(true)
      setNote(null)
      postOrchestratorSave({ prompt: value }).then(
        (fresh) => {
          setModel(fresh)
          setDraft(null)
          setSaving(false)
          setNote({ kind: 'ok', message: '' })
        },
        (error: unknown) => {
          setSaving(false)
          setNote({ kind: 'error', message: String((error as Error)?.message ?? error) })
        },
      )
    }

    return (
      <div style={CARD_STYLE}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{t.orchestratorSection}</div>
        {model === null ? (
          <div>{loadError !== '' ? loadError : t.loading}</div>
        ) : (
          <div>
            <div>
              <label style={FIELD_LABEL_STYLE}>{t.orchestratorPrompt}</label>
              <textarea
                style={PROMPT_TEXTAREA_STYLE}
                value={value}
                placeholder={model.defaultPrompt}
                disabled={saving}
                onChange={(event: { target: { value: string } }) =>
                  setDraft(event.target.value)
                }
              />
              <div style={NOTE_STYLE}>{t.orchestratorDefaultNote}</div>
            </div>
            <Footer savePending={saving} onSave={onSave} t={t} />
            {note === null ? null : (
              <StatusNote
                text={note.kind === 'ok' ? t.saved : note.message}
                tone={note.kind === 'ok' ? 'secondary' : 'error'}
              />
            )}
          </div>
        )}
      </div>
    )
  }
}

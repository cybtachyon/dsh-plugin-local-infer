/**
 * FormSections draws the server form model: each section's group header and
 * its fields, every field bound to the local draft (a typed keystroke shows
 * in the input immediately; the server value only surfaces after the
 * debounced re-price settles), with the engine's no-parameter fallback
 * line. Field is rendered as a JSX element, never a function call, so a
 * re-price that changes the field list cannot vary the enclosing tree's
 * hook count (the hook-order invariants 308/310).
 * @module dsh-plugin-local-infer/client/render/02-components/FormSections
 */

import type { CSSProperties, ReactNode } from 'react'
import type { FormModel, WarningModel } from 'dsh-plugin-local-infer/ui'
import { SECTION_STYLE } from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import type { CardDraft } from '../../store/types.ts'
import { react } from '../react.ts'
import { Field, type OnValue } from './Field.tsx'

// The empty-form line: an engine whose spec declares no parameters.
const NO_PARAMETERS_STYLE: CSSProperties = { fontSize: 12, opacity: 0.7 }

export interface FormSectionsProps {
  // The server form model: sections of parameter fields, grouped.
  formModel: FormModel
  // The current draft: the form values' source (never the summary).
  currentDraft: CardDraft
  onValue: OnValue
  // The guideline warnings anchored to field keys.
  inlineWarnings: Record<string, WarningModel[]>
  help: boolean
  t: TextTable
}

/**
 * FormSections renders the form model's sections, or the no-parameters
 * line when the engine declares none.
 */
export function FormSections(props: FormSectionsProps): ReactNode {
  const { formModel, currentDraft, onValue, inlineWarnings, help, t } = props
  const hasFields = formModel.sections.some((section) => section.fields.length > 0)
  if (!hasFields) {
    return <div style={NO_PARAMETERS_STYLE}>{t.noParameters}</div>
  }
  return (
    <>
      {formModel.sections.map((section) => (
        <div key={section.group}>
          <div style={SECTION_STYLE}>{section.group}</div>
          {section.fields.map((field) => {
            // The field value binds to the local draft, not the server
            // render model, so a typed keystroke shows in the input
            // immediately. The server model (field.value) resolves the spec
            // default and only surfaces after the debounced re-price
            // settles. A key the user has not edited is absent from the
            // draft, so it falls back to the model.
            const draftValue = currentDraft.config[field.key]
            const effectiveField =
              draftValue !== undefined
                ? { ...field, value: draftValue }
                : field
            return (
              <div key={field.key}>
                <Field
                  field={effectiveField}
                  onValue={onValue}
                  inlineWarnings={inlineWarnings[field.key] ?? []}
                  help={help}
                  t={t}
                />
              </div>
            )
          })}
        </div>
      ))}
    </>
  )
}

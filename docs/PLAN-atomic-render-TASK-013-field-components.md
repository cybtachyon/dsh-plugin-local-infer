# TASK-013 - Extract the form components from Card.tsx

Extract the form building blocks `Card.tsx` draws inline into
`packages/client/src/render/02-components/`, composed only from `00-global` and `01-atoms`:

- `Field.tsx`: `renderField` and `FieldProps` become a component that draws one form-model field
  (control dispatch, label row, disabled reason, help row, inline warnings). Render it as a JSX
  element, never a function call.
- `FormSections.tsx`: the `formModel.sections.map(...)` block, including the draft-value override
  that binds a field to the local draft, and the `noParameters` empty line.
- `LabeledSelect.tsx`: the label-plus-select-plus-help row the Engine, Model, and Build mode rows
  repeat three times, so the row shape has one home.
- `StatusNote.tsx`: the one-line `fontSize: 12` status line the download, launch, stop, and register
  detail blocks repeat, so the detail wording pattern has one home.
- `ModelStatusRow.tsx`: the `hfCliDetected` / `noHfCli` block (the command line plus download button
  and the install link) with its styles co-located.
- `MeasureHint.tsx`: the `not-measured` hint line.

Update `Card.tsx` to compose them. Keep every existing behaviour and DOM node unless Q4 says
otherwise.

**Definition of Done:** `pnpm typecheck` green; `npx vitest run packages/client/tests/card.spec.ts`
and the rest of `npx vitest run packages/client/tests` green; the engine/model/build rows all render
through `LabeledSelect`; `pnpm build` output committed.

**Follow-up (from the TASK-007 split):** five body free-text inputs (the model directory and the four
platform rows) still draw a raw `INPUT_STYLE` input instead of the `01-atoms/TextInput.tsx` atom, and
the model-status link hand-writes `var(--dsw-alias-accent, #0a84ff)`. The rows this task extracts
render `TextInput`; the raw accent literal is a TASK-022 vocabulary site. Landed in TASK-013: the
five inputs render `TextInput` from the two row components that now own their markup,
`02-components/ModelDirectoryRow.tsx` and `02-components/EnginePlatformSection.tsx` (the follow-up
named the five rows but no file listed them; without a home they would have stayed inline JSX the
TASK-016 layout may not own). The accent literal stays hand-written with a TASK-022 comment at the
site, alongside the hand-written mono and label-token spellings the moved blocks carried.

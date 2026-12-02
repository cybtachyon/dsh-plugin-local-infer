# TASK-008: Add the drop-down, override field, and help text to the Orchestrator card

The card today is: section title, the `Orchestrator Prompt` textarea, the
restore-default note, and the Save row. The new controls sit above the prompt
field, in the order the request gives.

## Changes

- `packages/client/src/render/03-layouts/OrchestratorCard.tsx`
  - Layout order inside the card body:
    1. `orchestratorDirLabel` above the drop-down.
    2. The three-line `orchestratorDirHelp` note under the drop-down.
    3. `orchestratorDirOverrideLabel` above the override text field (always
       visible, not only when Override is selected).
    4. The existing prompt field and its note.
    5. `orchestratorPromptTokensHelp` under the textarea, after the existing
       note.
    6. The existing `Footer` and save note, unchanged.
  - Reuse the atoms, do not re-declare controls:
    - `renderSelect` from `../01-atoms/Select.tsx` with
      `items: [{ id: 'repo', label: t.orchestratorDirRepo }, { id: 'temp', … },
      { id: 'override', … }]`, `value` the drafted mode, `onSelect` the draft
      setter, and an element `id` so the label associates.
    - `TextInput` from `../01-atoms/TextInput.tsx` for the override path, with
      the resolved `model.orchestrationDir` as the `placeholder` so the field
      shows the fallback it would use when left empty.
    - The stacked `FIELD_LABEL_STYLE` label shape this card already uses; do
      not pull the engine card's 120px `ROW_STYLE` / `LABEL_STYLE` grid in here.
  - Extend `NOTE_STYLE` with `whiteSpace: 'pre-line'` so the three-line help
    renders as three lines; the same style serves both quiet notes.
  - State: one draft for the mode and one for the override, each `null` until
    the user edits it and reading `model.orchestrationDirMode` /
    `model.orchestrationDirOverride` otherwise, matching how the prompt
    `draft` already works. `onSave` posts `prompt`, `orchestrationDirMode`, and
    `orchestrationDirOverride` together and clears all three drafts on the
    fresh model, exactly as the prompt draft resets.
  - Keep the component hook-free below the card (any extracted subcomponent
    takes plain value and callback props, no hooks: `card.spec.ts` walks the
    element tree under a stub hook dispatcher).
- `packages/client/src/render/00-global/tokens.ts`: add nothing unless a style
  genuinely gets read by two or more files.

## Definition of Done

- The card renders the drop-down with the three requested labels, the three-line
  help text, the override field titled `Orchestrator Directory Override`, and
  `Supported tokens: {{orchestration-dir}}` under the textarea.
- Editing the drop-down or the override and pressing Save posts all three
  fields; a host error still lands in the `StatusNote`.
- `pnpm test packages/client` is green for the specs that do not yet know the
  new controls; the spec updates that do are TASK-009's job, so keep the change
  additive and land this task with `pnpm typecheck` clean.
- `pnpm build` regenerates `dsh/client.js` and the emit is committed with the
  change.

## Dependencies

TASK-006, TASK-007. Gates TASK-009, TASK-010.

# TASK-007 - Extract the atoms Card.tsx draws inline

Extract the controls `Card.tsx` renders as inline JSX into atoms under
`packages/client/src/render/01-atoms/`, and replace the inline JSX with the atom (rendered as a JSX
element, never a function call, per the Card hook-order comment). The rendered DOM is not frozen
(Questionnaire Q4), so a duplicate control becomes one atom.

- `RangeInput.tsx`: the `<input type="range">` from `renderField` (accent colour, `colorScheme`,
  and the min/step defaults).
- `TextInput.tsx`: the free-text input (`INPUT_STYLE` plus the disabled opacity) from `renderField`.
- `CircleButton.tsx`: the circular header button (the `?` help toggle and the `↻` refresh), owning
  `HELP_BUTTON_STYLE` (out of `styles.ts`).
- `HelpRow.tsx`: `renderHelpRow` (out of `render/primitives.tsx`), owning `HELP_ROW_STYLE` (out of
  `styles.ts`).
- `InlineWarning.tsx`: the per-field warning line, owning `INLINE_WARNING_STYLE` (out of
  `styles.ts`).
- `Checkbox.tsx`: give the atom an optional `label` so the field-level bare checkbox in `renderField`
  (the accent-coloured native input with no inline label) renders through the same atom as the
  labelled ones. Record the rendered difference in the atom's doc comment.

Update `Card.tsx`, its callers, and the specs that assert on these controls; the specs keep covering
each control's composed state (Questionnaire Q5).

**Definition of Done:** `pnpm typecheck` green; `npx vitest run packages/client/tests` green; every
extracted atom carries the explanatory comment that travelled with it; `pnpm build` output committed.

**Follow-up (from TASK-005 review):** `renderProcessButton` and `ProcessButtonOpts` had no owning
task, so this task adopts them as `01-atoms/ProcessButton.tsx` (it composes Button and Throbber). Its
call sites are `Card.tsx`, `02-components`-bound `ChatTemplateField.tsx`, `DepsPanel.tsx`, and
`ProviderList.tsx`; repoint them at the atom. TASK-018 cannot delete the `render/primitives.tsx`
shim until both `renderHelpRow` and `renderProcessButton` have homes.

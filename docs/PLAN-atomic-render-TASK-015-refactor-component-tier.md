# TASK-015 - Refactor: component tier

Review the files touched by the previous 6 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

Scope notes: a `02-components` file imports `00-global`, `01-atoms`, and the seams under `render/`
only; report and fix a component importing a layout. The panels keep the `store` prop (Questionnaire
Q3), so raise a props-in conversion only where it is a marked architectural improvement, and record
the call in this file.

**Definition of Done:** the risks above are either fixed or recorded as a follow-up line in this file
with a reason; `pnpm typecheck` and `npx vitest run packages/client/tests` green; build output
committed.

**Follow-up (from TASK-001 review):** `02-components/ProviderList.tsx` `NEW_PROVIDER_LABEL_STYLE`
(was `render/ProviderList.tsx:160`) pairs `--dsw-alias-label-secondary` with the tertiary fallback
`rgba(127,127,127,0.8)`; it goes to TASK-022 and the site carries a comment. The hand-duplicated
`var(--dsw-alias-label-error, #ff3b30)` (was `:343`) landed in TASK-010:
`ENTRY_LOGS_BUTTON_STYLE` now reads `TOKEN_LABEL_ERROR`, leaving the `03-layouts/Card.tsx` twin
(was `Card.tsx:382`) to TASK-022.

**Follow-up (from the TASK-010 move):** `02-components/ProviderList.tsx` `ENTRY_ROW_STYLE`
contributes a bare `borderRadius: 6` and the `1px solid rgba(127,127,127,0.25)` hairline (LogsPanel
reads the same hairline) to the radius- and stroke-token decisions this tier's refactor owns. The
`ENTRY_LOGS_BUTTON_STYLE` pair (`TOKEN_LABEL_ERROR` over the `GHOST_BUTTON` spread, spread last so
the ghost's `color: 'inherit'` read survives) is hand-duplicated by the title-bar Logs control in
`Card.tsx`; promote one shared danger-ghost constant once the layout tier settles.

**Follow-up (from the TASK-009 move):** `02-components/Meter.tsx` divides by `1024 / 1024 / 1024` and
calls `.toFixed(2)` at three sites (the segment tooltip, the reserve readout, the unknown-engines
body): decide here whether that is one module-private GiB formatter. The same file contributes two of
the bare `borderRadius: 6` reads (`METER_BAR_STYLE` and `UNKNOWN_ENGINES_STYLE`) to the radius-token
promotion TASK-009 hands to this tier's refactor.

**Follow-ups (from the TASK-013 extraction):**
- `ModelDirectoryRow.tsx` and `EnginePlatformSection.tsx` were extracted here beyond the task doc's
  file list, because those five free-text rows had no owner anywhere in the graph and a
  `03-layouts` file may not draw rows (TASK-016). Re-adjudicate their names and housing, or confirm
  them.
- `ChatTemplateField.tsx` still hand-draws its custom-template input with the
  `INPUT_STYLE` + `DISABLED_OPACITY` composite. Convert it to the `01-atoms/TextInput.tsx` atom, or
  record the reason it stays.
- The `fontSize: 12` note line now has three spellings: `StatusNote.tsx`,
  `ChatTemplateStatusRow.tsx`'s module-private `NOTE_STYLE`, and the raw `summaryNote` div still in
  `Card.tsx`. Consolidate onto `StatusNote` where the semantics match, and record any that must stay.

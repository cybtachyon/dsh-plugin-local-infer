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

**Follow-up (from TASK-001 review):** `render/ProviderList.tsx:160` pairs
`--dsw-alias-label-secondary` with the tertiary fallback `rgba(127,127,127,0.8)`, and `:343`
hand-duplicates `var(--dsw-alias-label-error, #ff3b30)`. Both go to TASK-022; note them here so the
reconciliation has an owner.

**Follow-up (from the TASK-009 move):** `02-components/Meter.tsx` divides by `1024 / 1024 / 1024` and
calls `.toFixed(2)` at three sites (the segment tooltip, the reserve readout, the unknown-engines
body): decide here whether that is one module-private GiB formatter. The same file contributes two of
the bare `borderRadius: 6` reads (`METER_BAR_STYLE` and `UNKNOWN_ENGINES_STYLE`) to the radius-token
promotion TASK-009 hands to this tier's refactor.

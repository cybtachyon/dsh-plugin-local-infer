# TASK-019 - Refactor: layout tier

Review the files touched by the previous 3 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

Scope notes: `03-layouts` is the only tier allowed to compose other tiers; report and fix a component
that imports a layout. A layout that derives a value a component already derives (a repeated
`buildModes` computation, a second `derive*` read) hands the derivation down instead of repeating it.

**Definition of Done:** the risks above are either fixed or recorded as a follow-up line in this file
with a reason; `pnpm typecheck` and `npx vitest run packages/client/tests` green; build output
committed.

**Follow-up (from TASK-001 review):** `Card.tsx:382`, `:685`, and `:700` diverge from `tokens.ts`
(label-error duplicated by hand, label-primary `rgba(0,0,0,0.8)`, font-mono bare `monospace`).
Hand them to TASK-022, which runs next.

**Follow-ups (from the TASK-018 sweep):**
- `packages/client/tests/styles.spec.ts` is named after the deleted `src/styles.ts`, and its `describe`
  label still lists that module. Rename the file for what it now pins (the `00-global` token and style
  surface) and sync the label; the test tree stays flat.
- `00-global/tokens.ts` keeps a "formerly styles.ts" provenance comment. Drop it here or leave it for
  the TASK-021 docs pass, and say which.

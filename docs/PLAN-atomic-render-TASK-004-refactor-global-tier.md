# TASK-004 - Refactor: global tier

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

Scope notes: restrict fixes to `render/00-global/**` and the two seams under `render/`. `00-global`
holds design tokens and broadly-applied CSS only (Questionnaire Q1), and imports nothing from
`01-atoms`, `02-components`, or `03-layouts`; report and fix any upward import.

**Definition of Done:** the risks above are either fixed or recorded as a follow-up line in this file
with a reason; `pnpm typecheck` and `npx vitest run packages/client/tests` green; build output
committed.

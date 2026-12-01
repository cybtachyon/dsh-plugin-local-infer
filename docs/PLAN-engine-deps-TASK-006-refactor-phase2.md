# TASK-006 Refactor: phase 2 owning commits

Review the files touched by the previous 4 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

Scope note: the review range is the commits landed by TASK-002 through
TASK-005 (plus TASK-001's commit where it touched the same files, such as
`systemDeps.ts` and the Basalt profiles). A resolved risk gets its own
commit; a risk deliberately kept gets a one-line reason appended here.

Definition of Done: each listed risk is either resolved in a commit or
recorded here as a deliberate keep with its reason; `pnpm build`, `pnpm
test`, and `pnpm lint` green; commits include rebuilt `lib/` when `src/`
moved.

Dependencies: TASK-002..005. Blocks TASK-007.

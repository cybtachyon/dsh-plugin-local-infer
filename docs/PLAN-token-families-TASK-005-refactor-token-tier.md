# TASK-005 - Refactor review of the migration commits

Review:

Review the files touched by the previous 2 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

Notes specific to this migration:

- The color-mix fill family must read as one recipe per state, differing only
  in the state token and the host Tag's percentages; express that with one
  shared builder only if it removes duplication rather than adding a layer.
- TOKEN_BG_MODULE is read by three files; TOKEN_STROKE_* must stay distinct
  when the modes' values genuinely differ (l2 vs l3 vs l4) and merge when they
  do not.
- The new-token chain plus nested legacy chain in each constant is deliberate
  (pre-family hosts); that is not duplication to collapse.

**Definition of Done:** each listed risk is answered with either "not present"
or the commit that resolves it, recorded in this file. `pnpm typecheck` and
`pnpm test` exit 0.

## Dependencies

- TASK-003 and TASK-004 (their commits are the review subject).

# TASK-014 Refactor pass over the touched files

Review the files touched by the previous 13 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

## Focus this pass

- The `basalt.ts` module header now carries audit prose. Keep the data file's
  header about the data, and move audit narrative that only the capture doc needs
  into `docs/basalt-api-gap.md`.
- `basaltConfigContent` in `basaltAdapter.ts`: the per-model gates after the slot
  gate removal. Say whether the remaining two gates still want one function or a
  small table keyed by facts column.
- The facts table's row comments against the columns: a fact that lives only in a
  comment, and that a gate or a renderer could read, belongs in a column.

## Definition of done

- Each risk is either resolved in a commit or recorded as not present, with the file
  and line that show it.
- `pnpm build`, `pnpm test`, and `pnpm lint` still pass after the last refactor
  commit.

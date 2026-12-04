# TASK-008 Refactor: engine pass

Phase 3 close. Depends on: TASK-003, TASK-004, TASK-005, TASK-006, TASK-007.

Review the files touched by the previous 5 commits and identify the
following code risks:

- **Multiple Sources of Truth**: Same calculations done in multiple places.
- **Duplicate Code**: Nearly-identical code in multiple methods.
- **Bloaters**: Too many things done in a single method or class.
- **Data Clumps**: Single variables that travel in a group for multiple methods.
- **Shotgun Edits**: Commits with singular changes that touch multiple files.
- **Feature Envy**: Method where over 50% of the code manipulates a different class.
- **Magic Numbers**: Literals without context in method bodies.
- **Overengineering**: Methods with single lines of code or slim classes.

Then address and resolve each risk.

## Definition of Done

- Findings list in the commit message; each risk fixed or argued away.
- `pnpm typecheck` and `pnpm test` still pass.

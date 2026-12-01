# TASK-006 Refactor review of the Phase 2 moves

**Phase 2 close-out.**

Review the files touched by the previous 3 commits and identify the following
code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

Focus for this phase: the moved helper modules (`packages/core/src/spec-render.ts`,
`packages/core/src/deploy-steps.ts`), the shim/`adapters.ts` remnant, and the
import graph between core, providers, ui, and service. A risk deliberately
kept (with the reason) is recorded in `PLAN-adapter-base.md` under
`## Phase 2 refactor notes`.

Definition of Done: every listed risk either resolved or recorded with a
reason; `pnpm build`, `pnpm test`, `pnpm test:coverage`, `pnpm lint` green;
commit `refactor(core): Resolve the Phase 2 move review findings (TASK-006)`.

# TASK-007: Refactor pass over Phase 1 and Phase 2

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

## Scope

The commits behind TASK-001 through TASK-006. Files in view:
`packages/providers/src/engines/ninfer/ninferAdapter.ts`,
`packages/providers/tests/adapter-parity.spec.ts`,
`packages/core/src/adapter.ts`, `packages/core/src/models.ts`,
`packages/core/src/index.ts`, `packages/ui/src/viewmodels/summary.ts`,
`packages/ui/src/ops/engine.ts`, `packages/core/src/launch-command.ts`, and the
six adapter files.

## Definition of Done

- Each of the eight risk headings gets a one-line verdict (resolved, or
  not present with the reason) in the commit message body.
- No behavior change: `pnpm test`, `pnpm build`, `pnpm lint`,
  `pnpm test:coverage` green with the `vitest.config.ts` thresholds.
- Any risk deliberately left unresolved gets a code comment naming the reason.

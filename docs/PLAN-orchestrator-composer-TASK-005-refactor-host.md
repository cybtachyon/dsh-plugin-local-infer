# TASK-005: Refactor the host half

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

# Scope

The files the four host tasks touched: `packages/orchestrator/src/config.ts`,
`packages/orchestrator/src/session-mode.ts`, `packages/orchestrator/src/index.ts`,
`packages/orchestrator/src/route.ts`, and their specs.

Carried-in risks to resolve here so they are not raised again in Phase 3:

- Two file stores with the same shape: scratch dir creation, sanitize-on-read, the
  null-until-first-read holder, refresh-after-write. Name the shared shape once
  (one small local helper or an explicitly recorded reason to keep two).
- The `''` "no entry" sentinel appears in the store, the resolver, and the route
  payload. One named constant.
- `readDirMode` and `readSessionMode` must stay two honest validators over two
  domains, not one validator with a flag parameter.
- `MAX_TRACKED_SESSION_MODES` and the eviction rule need their reason inline.
- The `ORCHESTRATION_NONE` comparison appears in the section provider, the route
  payload, and the resolver. Confirm `injected` is computed in one place only.

# Definition of Done

- Each risk above is either fixed or recorded as not present, in the Results
  section at the bottom of this file.
- `npx vitest run packages/orchestrator/tests` is green and
  `npx tsc -b packages/orchestrator/tsconfig.json --force` is clean.
- `pnpm lint` is clean for the touched paths.
- The regenerated `packages/orchestrator/lib/**` emit is committed with the
  refactor.

# Dependencies

- Depends on: TASK-001 through TASK-004.
- Gates: TASK-011.

# Results

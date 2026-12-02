# TASK-010: Run every repo gate and land the tracked emit

Full-repo verification after the host and client halves are done.

## Steps

1. `pnpm build` (forces the emit, rebuilds `dsh/client.js`, normalizes
   newlines, and fails on a missing or emptied artifact).
2. `pnpm typecheck`.
3. `pnpm typecheck:tests`.
4. `pnpm test` (the whole Vitest suite).
5. `pnpm test:coverage` (the `vitest.config.ts` thresholds: lines 90, functions
   93, branches 78, statements 90). A new branch in the resolver, the route
   guard, or the card needs a spec of its own to hold the branch number up.
6. `pnpm lint`.
7. Stage the change plus the tracked emit (`packages/orchestrator/lib/**`,
   `packages/client/…` outputs, `dsh/client.js`), then
   `prek run --files <staged paths>`.
8. Commit with a message that carries no assistant attribution (the
   `commit-msg` hook rejects the pattern this repo bans).

## Definition of Done

- Every command above exits 0.
- `git status --short` is empty after the commit: no untracked emit, no
  phantom newline churn.
- Report the coverage deltas in the commit body's follow-up message to the
  parent agent.

## Dependencies

TASK-001 through TASK-009.

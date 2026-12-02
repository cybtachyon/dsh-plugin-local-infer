# TASK-001 core-src

Strip plan/task artifact references from comments and doc strings in:

- `packages/core/src/run-log.ts`
- `packages/core/src/deploy-steps.ts`
- `packages/core/src/models.ts`
- `packages/core/src/progress.ts`
- `packages/core/src/estimator.ts`
- `packages/core/src/reserve.ts`
- `packages/core/src/deps.ts`

Follow Editing rules R1-R7 and the strict grep gate in
`PLAN-COMMENT-STRIP.md` (repo root). Only edit the files listed above.

Definition of Done: the strict gate is empty for these files; rules held; the
exact paths committed; `git status --porcelain` empty for them.

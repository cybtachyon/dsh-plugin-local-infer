# TASK-007 full-verification

Run every repo verification gate and land any remaining `lib/` drift.

Steps:

1. `pnpm build` (tsc -b --force, client bundle, format, verify-emit).
2. `pnpm test` (full vitest run, no filter).
3. `pnpm test:coverage` clears the `vitest.config.ts` thresholds (lines 90 /
   functions 93 / branches 78 / statements 90).
4. `pnpm lint` (eslint .) clean.
5. `prek run --files <every path this plan touched>`.
6. If any artifact drifted, commit it.

Definition of Done: all five gates green in one pass; `git status` clean.

Dependencies: TASK-006.

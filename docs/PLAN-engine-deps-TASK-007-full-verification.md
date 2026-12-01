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

## Results (2026-11-30)

All five gates green in one pass at HEAD 4e23d44, run in sequence so no two
of them wrote to the tree at once:

- `pnpm build`: `dsh/client.js` 151176 bytes; verify-emit reports 608 tsc
  artifacts intact across 7 packages.
- `pnpm test`: 90 files, 1730 tests passed (up from 1715 at the previous
  plan's sweep; TASK-006 widened the dep invariant loops).
- `pnpm test:coverage`: All files 95.97 lines / 85.2 branches / 95.19
  functions / 95.4 statements, above the 90 / 78 / 93 / 90 thresholds.
- `pnpm lint`: clean, exit 0.
- `prek run --files` over the 90 paths the plan touched in
  `2a06256..HEAD`: trailing-whitespace, end-of-files, and
  check-added-large-files all passed; jactionlint skipped (no
  `.github/workflows` path in the set).

Step 6 was a no-op: after the forced `tsc -b --force` rebuild,
`git status --porcelain -- 'packages/*/lib' 'dsh'` reported zero lines, so
the committed emit already matched the sources and there was no drift to
land. `git status --porcelain` was likewise empty across the whole tree.

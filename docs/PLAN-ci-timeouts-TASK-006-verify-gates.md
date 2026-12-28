# TASK-006: Verify gates

## Objective

Prove the whole repository gate set passes with the fix in place.

## Steps

1. Run `pnpm build`.
2. Run `pnpm typecheck:tests`.
3. Run `pnpm test` and, if coverage thresholds are in scope, record
   `pnpm test:coverage` results.
4. Run `pnpm lint`.

## Definition of Done

- Build, test typecheck, test suite, and lint all exit zero, with
  commands and results recorded.
- Any pre-existing failure unrelated to this change is named and
  separated from the timeout fix, not silently absorbed.

## Result

Recorded 2026-12-28 on HEAD `912cef9`. All four gates ran in the
order given by the delegating agent (`pnpm build`,
`pnpm typecheck:tests`, `pnpm test`, `pnpm lint`) and all exited 0.
No gate changed the tree: `git status --porcelain` was empty after
each gate, so no `lib` re-emit was needed and no
`scripts/build-format.mjs` pass was required. `pnpm test:coverage`
was not run: the delegating agent defined the gate set as the four
commands above, and the Definition of Done names build, test
typecheck, test suite, and lint only.

Environment: `samhostc`, Node `v26.15.0`, pnpm `12.11.2`,
`/bin/sh -> bash` (local run; dash/CI-shell verification remains
TASK-007's repeat-stability scope, not a gate in this task).

### Gate results

- `pnpm build`: exit 0, 1.88 s wall. `tsc -b --force`,
  `node scripts/build-client.mjs` wrote `dsh/client.js`
  (174230 bytes), `node scripts/build-format.mjs`, and
  `verify-emit: 792 tsc artifacts intact across 7 packages`.
- `pnpm typecheck:tests`: exit 0, 0.91 s wall. `tsc -b` over the
  eight `packages/*/tsconfig.tests.json` projects, no output.
- `pnpm test`: exit 0, 1.92 s wall (Vitest duration 1.45 s).
  105 test files, 2109 tests passed, 0 failed. The two
  SIGTERM-escalation tests that timed out in CI run 52206720838
  passed locally: `packages/providers/tests/adapters.spec.ts`
  (run) 305 ms and (runStream) 304 ms; file total 153 tests in
  792 ms. `packages/service/tests/local-infer.spec.ts` SIGTERM
  test 304 ms; file total 109 tests in 948 ms. One pre-existing
  non-fatal stderr notice during the run (outdated JSX transform
  warning from `packages/client/tests/numberfield.spec.ts`):
  warning only, no test failed, unrelated to the timeout fix.
- `pnpm lint`: exit 0, 2.44 s wall. `eslint .`, no output.

### Pre-existing issues for parent review

None newly discovered in this task. No gate failed, so no failure
needs separation from the timeout fix. The two issues carried
forward from TASK-005 remain open and unchanged by this task:
(1) cap timers in providers `run` and service `downloadRunner`
send a single SIGTERM with no SIGKILL escalation; (2) cap timers
do not guard on `exitCode` / `signalCode` before signalling.
Both match pre-TASK-003 behaviour and were deferred as
behaviour changes, not refactor or gate failures.

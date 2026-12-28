# TASK-005: Refactor review

## Objective

Review the code changed by the fix tasks for structural risks introduced
or exposed by the timeout work, and resolve each risk found.

## Steps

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

## Definition of Done

- The review is recorded with a verdict per risk category.
- Each risk found is fixed in this task, or explicitly deferred with a
  reason in the task report.
- Tests for the touched files still pass after any refactor.

## Result

Recorded 2026-12-27 on HEAD `fe6b292`. Scope: the previous 4 commits.
TASK-001, TASK-002, and TASK-004 changed docs only; only TASK-003
(`e7080b8`) changed source, in `packages/providers/src/adapters.ts`
(`run`), `packages/service/src/index.ts` (`downloadRunner`), and
`packages/providers/tests/sudo.spec.ts`. The review covered those
hunks and their immediate neighbours (`runStream`, `guardedShellRunner`,
`signalProcess`, `signalChild`, `watchChildAbort`). No behaviour
changed in this task: the only edits are three comments (two in
`sudo.spec.ts`, one in `downloadRunner`), plus the regenerated
`packages/service/lib` emit.

### Fixes made (misleading comments only)

- `packages/providers/tests/sudo.spec.ts`: the header and the
  `FakeChild` comment still named the removed `exec` mock ("exec and
  spawn hand back fake children", "the exec/spawn mocks"). TASK-003
  replaced `exec` with `spawn` and settled through `close`; both
  comments now say `spawn` only.
- `packages/service/src/index.ts`: `downloadRunner`'s detach comment
  credited `signalChild`'s negative-pid signal, but the cap timer
  calls `signalProcess` directly (the abort path reaches it through
  `signalChild`). The comment now names `signalProcess`, matching
  the providers `run` comment.

### Verdict per risk category

- **Multiple Sources of Truth: no issue.** Each cap, grace, and tail
  size has one named constant (`RUN_TIMEOUT_MS`, `DOWNLOAD_TIMEOUT_MS`,
  `COMMAND_DETAIL_TAIL`, the abort grace constants). Prose restates
  "10-minute" and "2-hour", but no second numeric literal exists
  (grep for `600_000` / `7_200_000` hits only the constants and their
  emit). The mirrored `detachedChildren` / `signalProcess` /
  `signalChild` copies are one rule per package by design, stated in
  the existing comments, not a second source for one calculation.
- **Duplicate Code: no fix; duplication is by design.** The cap timer
  in providers `run` and service `downloadRunner` has the same shape
  (timer, group SIGTERM, clear on settle) because each package owns
  its child wiring; the caps, tails, and outcome shapes differ and
  merging them would cross the package boundary the existing comments
  draw. The `error` and `close` handlers both calling `resolve` is
  not a duplicate settle: a Promise settles once, the second call is
  a no-op, and `clearTimeout` is idempotent. That shape pre-dates
  TASK-003 in `runStream`, `guardedShellRunner`, and `downloadRunner`
  itself, so adding a `settled` flag to one or two of them would
  diverge from the other runners without changing behaviour.
- **Bloaters: no issue.** `run` grew from an `exec` callback to a
  spawn, tail collection, cap timer, and two settle handlers, but it
  remains one method doing one spawn and one outcome; the sudo guard
  and abort watch stay wired through the outer `child` binding and
  the `finally` disarm. Splitting it would duplicate that wiring.
- **Data Clumps: no issue.** No new group of variables travels
  together: `run` takes the existing `RunOptions`, the cap reads
  `RUN_TIMEOUT_MS` directly, and `downloadRunner` keeps its existing
  `(command, signal, onChunk, graceMs)` signature.
- **Shotgun Edits: no issue.** TASK-003 touched two packages because
  both held a non-detached shell child with the same dash-fork
  mechanism, and updated the one test that mocked the removed `exec`
  in the same commit. One mechanism, one commit, no unrelated files.
- **Feature Envy: no issue.** `run` and `downloadRunner` manipulate
  their own `ChildProcess` through their own `signalProcess`; the
  sudo rule is delegated to core's `guardSudoCommand`, not
  re-implemented against another class.
- **Magic Numbers: no issue.** TASK-003 introduced no bare literal:
  the 10-minute and 2-hour caps and the 1024-byte tails were already
  named constants, reused unchanged.
- **Overengineering: no issue.** The cap timer is the minimal
  replacement for the `exec` / `spawn` `timeout` option, which cannot
  signal a process group. No helper was extracted for the two cap
  call sites; that would be a cross-package abstraction for two uses.

### Cap semantics (flagged by TASK-003 and TASK-004): no change

Both cap timers send a single group SIGTERM and do not escalate to
SIGKILL. That matches the previous behaviour: `exec`'s and `spawn`'s
`timeout` options also sent only SIGTERM. The abort path escalates
separately (SIGINT, then SIGTERM after the grace period). No
regression was found, so cap semantics are unchanged. The cap timer
also does not check `exitCode` / `signalCode` before signalling the
way `signalChild`'s escalation does; it is bounded by `clearTimeout`
on both settle paths (`error` and `close`), and no spurious signal
was observed. Both points are deferred pre-existing behaviour, not
TASK-003 regressions.

### Verification

`pnpm exec vitest run packages/providers/tests/adapters.spec.ts
packages/service/tests/local-infer.spec.ts
packages/providers/tests/sudo.spec.ts`: exit 0, 3 files, 270 tests
passed (153 + 109 + 8); the SIGTERM tests took 307 ms, 313 ms, and
311 ms. `pnpm build` exit 0 (792 tsc artifacts verified); the only
lib diff is the `downloadRunner` comment in
`packages/service/lib/index.js`.

### Discovered pre-existing issues for parent review

1. Cap timers send a single SIGTERM with no SIGKILL escalation, so a
   child that ignores SIGTERM outlives its cap (the abort path
   escalates, the cap does not). Carried over from TASK-003 and
   TASK-004; matches the pre-TASK-003 `exec` / `spawn` timeout
   behaviour, so fixing it is a behaviour change, not a refactor.
2. Cap timers do not guard on `exitCode` / `signalCode` before
   signalling (unlike `signalChild`'s escalation). Bounded by
   `clearTimeout` on settle, with no observed spurious signal; a
   guard would need a test pinning the exit-to-`close` window.

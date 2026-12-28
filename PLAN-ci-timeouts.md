# CI test timeouts

Diagnose why CI fails with test timeouts in this repository and resolve the
root cause so `pnpm test` passes reliably under CI resource limits, without
masking real hangs by merely raising timeouts.

## Verification guidelines

- A fix counts only when the previously timing-out test file(s) pass
  repeatedly under a bare positional `pnpm exec vitest run <path>` invocation
  (no `--` filter trap) and the full `pnpm test` passes end to end.
- Local pass alone is insufficient evidence for a CI-only timeout; record
  wall-clock durations for the slowest files and compare against the
  Vitest default test timeout and the CI job timeout.
- Raising a timeout is not a fix unless the task proves the test was
  legitimately slow-but-finite and the new bound is derived from a measured
  duration with headroom.

## Evidence (from CI run 52206720838, main @ 5236b7a)

- `pnpm test` failed in 27 s; 2 of 2109 tests timed out at their
  explicit 15000 ms bound: the SIGINT-to-SIGTERM escalation tests in
  `packages/providers/tests/adapters.spec.ts` (`run` variant) and
  `packages/service/tests/local-infer.spec.ts`.
- The `runStream` twin passed in 308 ms and a neighbouring abort test
  took 10012 ms (the full `sleep 10`), so signals reached the shell but
  not its child.
- Locally (Arch, `/bin/sh` -> bash) the full suite passes in 1.6 s:
  bash execs a lone shell command, so the child pid is the command
  itself. On Ubuntu CI (`/bin/sh` -> dash, verified in an ubuntu:24.04
  container) dash forks, so the direct `child.kill` hits only the shell
  and the orphaned child holds the stdout/stderr pipes open forever.
- `run` (via `exec`, which ignores `detached`) and `downloadRunner`
  (via `spawn` without `detached`) are the only shell children not
  given their own process group; `runStream` and the service install
  runner already spawn detached and register in `detachedChildren`.

## Open questions

1. Which CI run failed: link or date, and did the failure read as a
   per-test timeout (Vitest, default 5000 ms), a hook timeout, or the
   30-minute `timeout-minutes` job cap in `.github/workflows/ci.yml`?
   Evidence: run 52206720838, per-test timeout at 15000 ms.
2. Which test file(s) or test name(s) timed out in that run, if named?
   Evidence: the two SIGTERM-escalation tests named above.
3. Is the fix expected to stay inside the test tier, or may production
   code change (for example, injectable poll caps or timer cleanup) when
   that is the root cause?
   Recommended: production code may change; the root cause is the
   missing process group, so `run` and `downloadRunner` must spawn
   detached like `runStream` and the install runner.
4. Should CI gain retries, parallelism changes, or a split test job, or
   must the suite pass deterministically on a single `pnpm test` run?
   Recommended: no retries or splits; fix the root cause and verify
   under a dash shell (ubuntu container), not only local bash.

## Answers

1. Run 52206720838, per-test 15000 ms timeouts.
2. The two SIGTERM-escalation tests named in the evidence.
3. Production code may change; spawn `run` and `downloadRunner`
   detached and register them in `detachedChildren`.
4. Deterministic single run, no retries; verify under a dash shell in
   an ubuntu container plus the full local gates.

### Phase 1: Diagnose

 - [x] [TASK-001-reproduce-time](docs/PLAN-ci-timeouts-TASK-001-reproduce-time.md)
 - [x] [TASK-002-isolate-suspects](docs/PLAN-ci-timeouts-TASK-002-isolate-suspects.md)

### Phase 2: Fix

 - [x] [TASK-003-fix-root-cause](docs/PLAN-ci-timeouts-TASK-003-fix-root-cause.md)
 - [x] [TASK-004-harden-timeout-config](docs/PLAN-ci-timeouts-TASK-004-harden-timeout-config.md)
  - [x] [TASK-005-refactor-review](docs/PLAN-ci-timeouts-TASK-005-refactor-review.md)

### Phase 3: Verify

 - [x] [TASK-006-verify-gates](docs/PLAN-ci-timeouts-TASK-006-verify-gates.md)
  - [x] [TASK-007-repeat-stability](docs/PLAN-ci-timeouts-TASK-007-repeat-stability.md)

## Dependencies

- TASK-002 depends on TASK-001.
- TASK-003 depends on TASK-002.
- TASK-004 depends on TASK-003.
- TASK-005 depends on TASK-003 and TASK-004.
- TASK-006 depends on TASK-005.
- TASK-007 depends on TASK-006.

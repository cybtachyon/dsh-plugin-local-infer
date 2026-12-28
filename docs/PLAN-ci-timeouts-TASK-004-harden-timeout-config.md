# TASK-004: Harden timeout configuration

## Objective

Make Vitest and CI timeout behaviour explicit and derived from measured
durations, without masking hangs.

## Steps

1. Decide from TASK-001/TASK-002 measurements whether explicit
   `testTimeout`/`hookTimeout`, a pool setting, or a CI job adjustment
   is justified. Default: keep the Vitest 5000 ms test timeout so slow
   tests fail loudly instead of passing silently.
2. If a bound changes, derive it from the slowest legitimate test plus
   headroom and record the derivation in a comment in
   `vitest.config.ts`.
3. Do not add retries that hide flakiness unless the questionnaire
   answer authorises it; prefer a deterministic fix from TASK-003.

## Definition of Done

- `vitest.config.ts` and/or `ci.yml` changes, if any, are justified by
  recorded measurements and documented in code comments.
- The full suite still passes with the final configuration.
- If no config change is justified, this task records that decision
  explicitly and changes nothing.

## Result

Recorded 2026-12-27 on HEAD `e7080b8`. Decision: no change to
`vitest.config.ts`, `.github/workflows/ci.yml`, or any per-test bound.
The TASK-003 root-cause fix removed the only timeout mechanism; the
measured durations below leave the Vitest default 5000 ms test timeout
and the 30-minute CI job cap with more than tenfold headroom, so a
raised or explicit bound would only mask hangs. No retries were added.

### Measurements (this task, current HEAD)

Environment: `samhostc`, Node `v26.15.0`, pnpm `12.11.2`, `/bin/sh ->
bash`. All invocations used bare positional paths, never `pnpm test --`.

Full suite, `pnpm exec vitest run --reporter=json`: exit 0, 2109 of 2109
tests passed, wall 2.11 s. Plain `pnpm test`: exit 0, 105 files, 2109
tests, Vitest `Duration 1.57s`, wall 2.06 s.

Slowest tests and files from the JSON run (assertion durations, file
`endTime - startTime`):

| Rank | Test / file | Duration (ms) |
| ---: | --- | ---: |
| 1 | `packages/ui/tests/bootstrap.spec.ts` :: apply bootstraps the plugin: all 13 routes register and dispose | 487.5 |
| 2 | `packages/providers/tests/adapters.spec.ts` :: SIGTERMs a SIGINT-ignoring child after the abort grace period (run) | 308.1 |
| 3 | `packages/providers/tests/adapters.spec.ts` :: SIGTERMs a SIGINT-ignoring child after the abort grace period (runStream) | 305.4 |
| 4 | `packages/service/tests/local-infer.spec.ts` :: SIGTERMs a SIGINT-ignoring child after the abort grace period | 304.1 |
| 1 | `packages/service/tests/local-infer.spec.ts` (109 tests) | 945.6 |
| 2 | `packages/providers/tests/adapters.spec.ts` (153 tests) | 780.3 |

No test exceeded 2000 ms, let alone the 5000 ms default. The previously
timing-out tests were rerun twice each with `--reporter=verbose`:
adapters `(run)` 326 ms then 321 ms, `(runStream)` 314 ms then 316 ms;
service SIGTERM 320 ms then 313 ms. Against their explicit 15000 ms
bounds that is roughly 1/48 of the bound, matching the TASK-003 dash
container runs (313 to 320 ms). The neighbouring aborted-download test
(`sleep 10`, explicit 15000 ms) now settles in 203 ms because the abort
kills the child, so it is not a legitimate slow test either.

### Decision per knob

- `testTimeout` / `hookTimeout` in `vitest.config.ts`: keep unset.
  The Vitest default 5000 ms applies and is already about 10x the
  slowest measured test (487.5 ms). Setting it explicitly would restate
  the default with no effect; raising it would delay hang detection
  for no measured need.
- Per-test 15000 ms bounds (adapters lines 2675 and 2697, local-infer
  lines 2493 and 2513): keep. They cover real-child-process tests
  whose legitimate duration is fixed by the 200 ms abort delay plus
  the 100 ms grace period, and they are the only bounds above the
  default. Lowering them was not justified: no measurement shows
  they hide a hang now that the process group is signalled, and a
  tighter bound would risk flakiness on a loaded CI runner for no
  benefit.
- Pool setting: keep unset (default `forks`, one isolated worker per
  file). Files already run in parallel; the slowest file takes under
  1 s. Vitest prints a suggestion to try `isolate: false` for about
  310 ms, but that is a startup optimisation, not a timeout fix, and
  dropping isolation risks cross-test state leaks.
- CI job (`timeout-minutes: 30` in `ci.yml:21`): keep. The failing
  CI run 52206720838 took 27 s and the current suite takes about
  26 s on CI against a 1800 s cap. The job cap was never the
  failure mode, and no step ordering change is needed.
- Retries: none added, per the questionnaire answer. The suite
  passes deterministically on a single run.

### Verification

`pnpm test` exited 0 with the final (unchanged) configuration:
105 test files, 2109 tests passed, Duration 1.57 s. No config file
was modified, so no build, typecheck, or lint rerun was needed for
this task; the only changed files are this task document and
`PLAN-ci-timeouts.md`.

### Discovered pre-existing issues for parent review

1. Carried over from TASK-003, not new: a cap timer sends a single
   group SIGTERM and does not escalate to SIGKILL if a child ignores
   it (the abort path does escalate, the cap does not). Flagged for
   TASK-005 review.
2. No other issues found. The `isolate: false` suggestion printed by
   Vitest is a speed hint only and was deliberately not adopted
   above.

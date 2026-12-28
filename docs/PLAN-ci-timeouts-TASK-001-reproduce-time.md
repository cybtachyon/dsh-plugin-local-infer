# TASK-001: Reproduce and time the suite

## Objective

Establish whether `pnpm test` times out locally, and measure per-file and
per-test durations to rank suspects before changing anything.

## Steps

1. Run the full suite with a verbose reporter and wall-clock timing,
   capturing output to a log file. Use a bare positional filter for any
   single-file reruns; never `pnpm test -- <path>`, which ignores the
   filter.
2. Record total duration, test/file counts, and the slowest files and
   tests. Note any `Test timed out in 5000ms`, hook timeouts, or hangs
   that leave the process alive after tests finish.
3. If the suite passes locally, record the machine and Node/pnpm
   versions and treat CI-only slowness as a hypothesis to test with
   suspect-file isolation in TASK-002.

## Definition of Done

- A baseline log and a written duration ranking exist in the task report
  (or in the plan file), naming at least the five slowest files.
- Any timeout reproduced locally is quoted verbatim with its test name.
- No source files are changed in this task.

## Result

Recorded 2026-12-27T18:10-08:00 on HEAD `c6b71d7`. No timeout was
reproduced locally. The full suite passes, and the two tests that timed
out in CI run 52206720838 at 15000 ms each take about 310 ms locally.
CI-only failure is therefore a hypothesis to test under a dash shell in
TASK-002, not a locally observed timeout.

### Environment

- Machine: `samhostc`, Linux 7.4.0-3-cachyos, x86_64, CachyOS Linux.
- Node `v26.15.0`, pnpm `12.11.2`.
- `/bin/sh -> bash`. This differs from Ubuntu CI, where `/bin/sh -> dash`.
- Raw logs and the JSON report were kept outside the repository under
  `/tmp/ci-timeouts-task001/`; the excerpts and rankings below are the
  committed baseline.

### Full-suite runs

JSON run: `pnpm exec vitest run --reporter=json --outputFile=...`
exited 0 with 478 of 478 test suites passed, 2109 of 2109 tests
passed, 0 failed, 0 pending, and 0 todo. The 478 suites are describe
blocks, not files: the run collected 105 test files. First file start
to last file end spanned 1446.5 ms; summed per-file wall times were
5742.4 ms and summed assertion durations were 5675.1 ms, because
files run in parallel workers.

Default-reporter run: `pnpm test` exited 0 with wall time 2.228 s
including pnpm startup and Vitest `Duration 1.58s` (transform 37%,
tests 34%, import 24%, environment 2%, worker 2%):

```text
 Test Files  105 passed (105)
      Tests  2109 passed (2109)
   Duration  1.58s (transform 37%, tests 34%, import 24%, environment 2%, worker 2%)
```

No `Test timed out in 5000ms` line, hook timeout, or post-test hang
appeared in either run; both processes exited 0 promptly.

### Five slowest files

Durations are Vitest file times. The two columns are the JSON run
(`endTime - startTime`) and the default-reporter run; both runs
produce the same five files in the same order, with run-to-run
variation of up to about 140 ms.

| Rank | File | Tests | JSON run (ms) | Default run (ms) |
| ---: | --- | ---: | ---: | ---: |
| 1 | `packages/service/tests/local-infer.spec.ts` | 109 | 988.9 | 983 |
| 2 | `packages/providers/tests/adapters.spec.ts` | 153 | 768.2 | 790 |
| 3 | `packages/ui/tests/bootstrap.spec.ts` | 3 | 636.5 | 772 |
| 4 | `packages/client/tests/mount-e2e.spec.ts` | 11 | 456.5 | 422 |
| 5 | `packages/ui/tests/summary.spec.ts` | 47 | 320.0 | 347 |

### Five slowest tests

Assertion durations from the JSON run:

| Rank | Test | Duration (ms) |
| ---: | --- | ---: |
| 1 | `packages/ui/tests/bootstrap.spec.ts` :: ui entry bootstrap apply bootstraps the plugin: all 13 routes register and dispose | 381.5 |
| 2 | `packages/providers/tests/adapters.spec.ts` :: nodeLifecycleHost (the live host the service wires in) SIGTERMs a SIGINT-ignoring child after the abort grace period (run) | 307.9 |
| 3 | `packages/providers/tests/adapters.spec.ts` :: nodeLifecycleHost (the live host the service wires in) SIGTERMs a SIGINT-ignoring child after the abort grace period (runStream) | 304.9 |
| 4 | `packages/service/tests/local-infer.spec.ts` :: model directory, hf CLI, and model download SIGTERMs a SIGINT-ignoring child after the abort grace period | 303.8 |
| 5 | `packages/service/tests/local-infer.spec.ts` :: model directory, hf CLI, and model download settles an aborted download when the signal kills the child | 202.9 |

The two CI-failing tests rank second and fourth locally, but at
roughly 1/48 of their explicit 15000 ms bounds (adapters lines 2675
and 2697, local-infer line 2513). Local slowness does not explain
the CI timeouts.

### Isolated suspect runs

All single-file runs used bare positional filters, never
`pnpm test -- <path>`:

| Run | Exit | Wall (s) | Vitest Duration | Result |
| --- | ---: | ---: | --- | --- |
| `pnpm exec vitest run packages/providers/tests/adapters.spec.ts` | 0 | 1.342 | 980ms | 153 passed; SIGTERM `(run)` 316ms, `(runStream)` 313ms |
| `pnpm exec vitest run packages/service/tests/local-infer.spec.ts` | 0 | 1.549 | 1.25s | 109 passed; SIGTERM test 309ms |
| `pnpm exec vitest run packages/providers/tests/adapters.spec.ts -t "SIGTERM"` | 0 | 1.293 | 966ms | 2 passed, 151 skipped; 317ms and 311ms |
| `pnpm exec vitest run packages/service/tests/local-infer.spec.ts -t "SIGTERM"` | 0 | 0.861 | 440ms | 1 passed, 108 skipped; 313ms |

### Conclusion

The suite is fast and green under bash, including in isolation. The
baseline above is the reference for TASK-002: any CI-only mechanism
must be reproduced with a dash shell or another CI difference, since
no local timeout exists to fix. No source files were changed.

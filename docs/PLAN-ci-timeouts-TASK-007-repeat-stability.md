# TASK-007: Repeat stability check

## Objective

Confirm the timeout failure does not recur under repeated execution.

## Steps

1. Run the two affected spec files inside an ubuntu:24.04 container
   (dash as `/bin/sh`), then run `pnpm test` locally twice more,
   recording durations.
2. If any run flakes or times out, return to TASK-002 with the new
   evidence instead of raising timeouts.
3. Record final total duration and slowest files for comparison with
   the TASK-001 baseline.

## Definition of Done

- Three consecutive full `pnpm test` runs pass.
- Final durations are recorded and no slower-than-baseline regression
  remains unexplained.

## Result

Recorded 2026-12-27 on HEAD `e9910e9`. No run flaked or timed out, and
no timeout was raised. No source files were changed.

### Container runs (dash)

Image `ubuntu:24.04` (Ubuntu 24.04.5 LTS), `/bin/sh -> dash`. The
committed tree was copied with `git archive HEAD` (no `node_modules` or
`.git`) to `/work/dsh-plugin-local-infer`, so the `dsh` path component
avoids the `parentPid` container artifact from TASK-002. Setup:
`ca-certificates`, `curl`, and `xz-utils` via apt; Node `v24.24.0`
(latest Node 24, satisfies `engines` `^24.22.3`), extracted from the
nodejs.org tarball; pnpm `12.11.2` via `npm install -g`; then
`pnpm install --frozen-lockfile` (exit 0). No fallback to the TASK-003
container evidence was needed.

Both runs used a bare positional path:

| Run | Exit | Wall (s) | Vitest Duration | Result |
| --- | ---: | ---: | ---: | --- |
| `pnpm exec vitest run packages/providers/tests/adapters.spec.ts` | 0 | 1.552 | 1.19 s | 153 passed; file 790 ms; SIGTERM `(run)` 314 ms, `(runStream)` 319 ms |
| `pnpm exec vitest run packages/service/tests/local-infer.spec.ts` | 0 | 1.459 | 1.10 s | 109 passed; file 747 ms; SIGTERM test 310 ms |

Setup note: `npm install -g pnpm@12.11.2` printed an `install-scripts`
warning that pnpm's scripts were not yet covered, but `pnpm --version`
reported `12.11.2` and the frozen install and both specs ran normally.

### Local full runs

`samhostc`, Node `v26.15.0`, pnpm `12.11.2`, `/bin/sh -> bash`. Three
consecutive `pnpm test` runs were made in this task (the delegating
instruction asked for two more; the third makes the Definition of Done
met on its own, in addition to the TASK-006 pass on the same code):

| Run | Exit | Wall (s) | Vitest Duration | Result |
| --- | ---: | ---: | ---: | --- |
| 1 | 0 | 2.030 | 1.62 s | 105 files, 2109 tests passed |
| 2 | 0 | 1.832 | 1.43 s | 105 files, 2109 tests passed |
| 3 | 0 | 1.935 | 1.46 s | 105 files, 2109 tests passed |

SIGTERM-escalation tests in every run: `(run)` 305/304/306 ms,
`(runStream)` 307/306/306 ms, service 304/304/304 ms. No `Test timed
out` line appeared. `git status --porcelain` was empty after the runs.

Five slowest files (Vitest file times, ms):

| Rank | File | Run 1 | Run 2 | Run 3 | TASK-001 default |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | `packages/service/tests/local-infer.spec.ts` | 967 | 959 | 948 | 983 |
| 2 | `packages/providers/tests/adapters.spec.ts` | 784 | 774 | 794 | 790 |
| 3 | `packages/ui/tests/bootstrap.spec.ts` | 695 | 652 | 858 | 772 |
| 4 | `packages/client/tests/mount-e2e.spec.ts` | 422 | 420 | 427 | 422 |
| 5 | `packages/ui/tests/summary.spec.ts` | 347 | 357 | 344 | 347 |

The same five files rank slowest in every run, in the same order
except for the bootstrap/adapters swap in run 3. All values sit
within the run-to-run variation of about 140 ms recorded in TASK-001,
and total durations (1.43 to 1.62 s Vitest, 1.83 to 2.03 s wall) match
the TASK-001 default run (1.58 s, 2.228 s wall). No
slower-than-baseline regression remains unexplained, and the SIGTERM
tests stay at about 1/49 of their 15000 ms bounds, as in TASK-001.

### Pre-existing issues for parent review

None newly discovered. The non-fatal outdated JSX transform stderr
notice appeared 12 times per local run, as in TASK-006: warning only,
no test failed. The two issues carried forward from TASK-005/TASK-006
remain unchanged: cap timers in providers `run` and service
`downloadRunner` send a single SIGTERM with no SIGKILL escalation, and
cap timers do not guard on `exitCode` / `signalCode` before signalling.

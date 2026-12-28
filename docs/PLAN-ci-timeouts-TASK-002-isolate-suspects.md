# TASK-002: Isolate suspect tests

## Objective

Narrow the timeout to specific tests and identify the mechanism: real
child processes, un-injected poll caps, real timers, leaked intervals or
servers, or genuine slowness.

## Steps

1. Rerun each suspect file alone (bare positional argument) and record
   whether it times out in isolation or only under parallel load.
2. Inspect suspect tests and the code they exercise for: real
   `spawn`/`setInterval`/`setTimeout` waits that production code should
   inject, `pollHealth` runs at full default cap, fake-timer misuse, and
   missing cleanup of child processes, servers, or timers.
3. Check `vitest.config.ts` for absent `testTimeout`, `hookTimeout`,
   pool, and retry settings, and check `.github/workflows/ci.yml` for
   the job timeout and step ordering.

## Definition of Done

- Each suspect file has an isolated-run verdict (pass / timeout / hang).
- At least one concrete root-cause mechanism is named per failing or
  slowest file, with file and line references.
- No fix is applied yet; findings are written up for TASK-003.

## Result

Recorded 2026-12-27 on HEAD `6688398`. Both suspects reproduce in
isolation under dash and only under dash. The `runStream` twin passes in
the same run. No source files were changed.

### Environment

- Image `ubuntu:24.04` (Ubuntu 24.04.5 LTS), `/bin/sh -> dash`.
- Node `v24.11.0` and pnpm `12.11.2`, matching the CI majors and the
  pinned pnpm version in `.github/workflows/ci.yml:36-45`. The Node
  version probe of the nodejs.org index returned empty, so the
  `v24.11.0` fallback pin in the container script was used.
- A copy of the worktree without `node_modules` or `.git`, installed
  with `pnpm install --frozen-lockfile` (exit 0). The host repo was
  not touched by the container runs.
- Every test invocation used a bare positional path, never
  `pnpm test -- <path>`. The `-t "SIGTERM"` runs added only a name
  filter to a bare positional path.

### Minimal probes

Dash forks the command; bash execs it. With a live `node -e` child,
`ps` showed the shell and the node process as separate pids under
`sh -c` (shell pid 2334, node pid 2336 with ppid 2334), while
`bash -c` showed one process (pid 2347 for both `BASH_PID` and
`NODE_PID`).

A detached-versus-direct signal probe of the same SIGINT-trapping
node child printed `detached=false: HUNG after 4s` with no output,
and `detached=true: close code=null sig=SIGTERM
stdout="sigterm-landed"`. The outer `timeout 20` returned 124 after
both lines, consistent with the first trial's orphaned node still
holding that trial's pipe write end. A `pkill` cleanup after each
test run left no orphan `node -e` processes.

### Isolated runs

| Run | Exit | Wall | Vitest duration | Verdict |
| --- | ---: | ---: | ---: | --- |
| `pnpm exec vitest run packages/providers/tests/adapters.spec.ts -t "SIGTERM"` | 1 | 17 s | 15.95 s | `(run)` timed out at 15048 ms; `(runStream)` passed in 319 ms; 1 failed, 1 passed, 151 skipped |
| `pnpm exec vitest run packages/service/tests/local-infer.spec.ts -t "SIGTERM"` | 1 | 16 s | 15.45 s | SIGTERM test timed out at 15038 ms; 1 failed, 108 skipped |
| `pnpm exec vitest run packages/providers/tests/adapters.spec.ts` | 1 | 16 s | 15.84 s | Same `(run)` timeout only; 152 passed, 1 failed |
| `pnpm exec vitest run packages/service/tests/local-infer.spec.ts` | 1 | 26 s | 25.52 s | Same SIGTERM timeout; 107 passed, 2 failed, the second failure being the `parentPid` container artifact below |

Each suspect file fails alone, so the timeout is not parallel load.
The `runStream` twin in the same file and the same run passes, so the
child, the signal rule, and the grace period are not at fault by
themselves.

### Mechanism

Both failing tests spawn a real `node` child that traps SIGINT, abort
after 200 ms, and pass `graceMs: 100` so only the SIGTERM escalation
can settle the promise: `packages/providers/tests/adapters.spec.ts:2656-2675`
(`run`) and `packages/providers/tests/adapters.spec.ts:2677-2697`
(`runStream`), `packages/service/tests/local-infer.spec.ts:2495-2513`
(`downloadRunner`).

1. `run` uses `exec` at
   `packages/providers/src/adapters.ts:303-305`, with no `detached`
   option available (see the comment at
   `packages/providers/src/adapters.ts:292-294`). The abort watch at
   `packages/providers/src/adapters.ts:327` calls `signalChild`
   (`packages/providers/src/adapters.ts:143-153`), which calls
   `signalProcess` (`packages/providers/src/adapters.ts:119-131`).
   The child is not in `detachedChildren`
   (`packages/providers/src/adapters.ts:108`), so `signalProcess`
   falls through to the direct `child.kill(signal)`, which reaches
   only the shell pid.
2. `downloadRunner` uses `spawn` with `shell: true` and no
   `detached` at `packages/service/src/index.ts:2137-2141`. Its abort
   watch at `packages/service/src/index.ts:2165` calls the mirrored
   `signalChild` (`packages/service/src/index.ts:2082-2092`) and
   `signalProcess` (`packages/service/src/index.ts:2058-2070`), which
   likewise falls through to the direct `child.kill(signal)` because
   the child is not in the service `detachedChildren`
   (`packages/service/src/index.ts:2048`).
3. Dash forks `node` as a child of the shell instead of exec-ing it.
   The direct SIGINT, and then the direct SIGTERM, therefore hit
   only the shell. The orphaned node child still traps SIGINT,
   ignores it, and holds the inherited stdout and stderr pipes
   open, so the `exec` callback and the `close` event that settle
   the promise never fire. Vitest reports the explicit 15000 ms
   test bound instead.

The two passing siblings spawn detached and register in
`detachedChildren`, so `signalProcess` signals the negative pid and
the whole process group:

- `runStream`: `packages/providers/src/adapters.ts:363-369`.
- The service install runner `guardedShellRunner`:
  `packages/service/src/index.ts:1988-1994`.

Ruled out by the same runs: fake-timer misuse, un-injected poll caps,
and leaked intervals or servers. The tests use real children, real
timers, and an injected `graceMs`; the neighbouring `sleep 10` abort
test at `packages/service/tests/local-infer.spec.ts:2483-2493` passes
in the full-file run. `vitest.config.ts:31-38` sets no
`testTimeout`, `hookTimeout`, pool, or retry, so the Vitest default
applies except where a test sets its own 15000 ms bound
(`packages/providers/tests/adapters.spec.ts:2675`,
`packages/providers/tests/adapters.spec.ts:2697`,
`packages/service/tests/local-infer.spec.ts:2513`). The 30-minute
job cap at `.github/workflows/ci.yml:21` is not the failure mode; the
container runs took 16 to 26 s per file.

The full service run took 25.52 s against 15.45 s for the SIGTERM-only
run. The extra time is consistent with the `sleep 10` abort test
waiting out its full sleep under dash, but its individual duration was
not captured in the run output kept here, so this is an inference
only.

### Discovered issues for parent review

1. `parentPid` failure is a container artifact, not a bug. The full
   service run failed `packages/service/tests/local-infer.spec.ts:1811-1818`
   because `dshProcessIdentifies`
   (`packages/service/src/index.ts:2350-2358`) requires `dsh` in the
   process command line, which the `/work` copy path lacks. The real
   checkout and CI paths contain `dsh-plugin-local-infer`, so the test
   passes there by design. No fix is needed.
2. The container script's Node index probe returned empty and fell
   back to `v24.11.0`. Reproducibility is unaffected for this
   verdict, but a later task that needs the latest Node 24 should
   pin the version explicitly.

### Conclusion for TASK-003

The root cause is the missing process group, not slowness. `run`
must stop using `exec` and spawn detached like `runStream`, and
`downloadRunner` must spawn detached, with both children registered
in their package's `detachedChildren` so `signalProcess` signals
the negative pid. No fix was applied in this task.

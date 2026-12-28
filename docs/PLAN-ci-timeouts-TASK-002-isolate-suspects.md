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

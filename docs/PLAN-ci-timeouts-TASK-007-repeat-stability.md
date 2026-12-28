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

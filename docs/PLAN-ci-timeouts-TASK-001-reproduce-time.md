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

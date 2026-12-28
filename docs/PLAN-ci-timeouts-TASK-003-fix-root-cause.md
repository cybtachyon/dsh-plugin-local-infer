# TASK-003: Fix the root cause

## Objective

Remove the mechanism found in TASK-002 so tests complete deterministically
and quickly, preferring injected clocks, caps, and fake hosts over real
waits.

## Steps

1. Confirmed mechanism: `run` (providers `exec`) and `downloadRunner`
   (service `spawn` with `shell: true`) are not detached, so under dash
   the direct signal hits only the shell and the orphaned child holds
   the pipes open. Fix: spawn `run` detached (exec ignores
   `detached: true`, so switch to `spawn` like `runStream`, preserving
   the 10-minute cap, shell option, and output-tail outcome) and spawn
   `downloadRunner` detached, registering both children in the
   package's `detachedChildren` WeakSet so `signalProcess` signals the
   process group. Apply the same pattern to both mirrored copies.
   Preserve the sudo-guard and abort-watch wiring on both paths.
2. Keep production behaviour unchanged unless the root cause is a
   missing seam; any production change needs a test pinning the new
   seam.
3. Rerun each fixed file alone, twice, and confirm no timeout and no
   leaked handles keeping the process alive.

## Definition of Done

- Every test named in TASK-002 passes alone, twice, with no timeout.
- No test passes only because its timeout was raised (TASK-004 decides
  any global bound separately).
- `git diff` for this task touches only files tied to a diagnosed
  mechanism.

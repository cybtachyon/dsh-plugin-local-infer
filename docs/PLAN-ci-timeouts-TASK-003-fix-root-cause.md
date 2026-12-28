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

## Result

Recorded 2026-12-27 on HEAD `b5a3859`. No test timeout was raised.

### Change

- `packages/providers/src/adapters.ts`: `run` now spawns detached via
  `nodeSpawn` (shell, `detached: true`, piped stdio) and registers the
  child in `detachedChildren`, so `signalProcess` signals the process
  group. The 10-minute `RUN_TIMEOUT_MS` cap is a timer that signals the
  group with SIGTERM and clears on settle, replacing `exec`'s timeout
  (spawn has no group-signalling timeout option). The sudo guard, abort
  watch, shell option, and the combined stdout+stderr 1024-byte tail
  outcome shape (`{ ok: true, stdout }` on a clean exit, `{ ok: false,
  detail }` otherwise) are preserved. Stale comments claiming `exec`
  cannot be detached were updated.
- `packages/service/src/index.ts`: `downloadRunner` now spawns detached
  and registers the child in its `detachedChildren` WeakSet. The 2-hour
  `DOWNLOAD_TIMEOUT_MS` cap is a group-signalling SIGTERM timer, cleared
  on settle. `onChunk`, the output tail, and the error/close outcome
  shape are preserved.
- `packages/providers/tests/sudo.spec.ts`: the plain-run fakes moved
  from the removed `exec` mock to `spawn`, settling through `close`.
  No timeout changed.

### Local runs (bare positional)

- `pnpm exec vitest run packages/providers/tests/adapters.spec.ts`:
  153 passed, duration 1.18 s; both SIGTERM tests took about 315 ms.
- `pnpm exec vitest run packages/service/tests/local-infer.spec.ts`:
  109 passed, duration 1.37 s; SIGTERM test took 311 ms.
- `pnpm exec vitest run packages/providers/tests/sudo.spec.ts`: 8 passed.
- SIGTERM-filtered runs twice each: providers 2 passed / 151 skipped
  (about 315 ms each) and service 1 passed / 108 skipped (about 315 ms
  each), both rounds.
- `pnpm build` exit 0 (lib churn limited to the two changed packages,
  normalized by `build-format.mjs`); `pnpm typecheck` and
  `pnpm typecheck:tests` exit 0.

### Container runs (dash)

Image `ubuntu:24.04`, `/bin/sh -> dash`, Node `v24.11.0`, pnpm
`12.11.2` (npm-installed after corepack's pnpm shim failed to appear),
a copy of the worktree without `node_modules` or `.git` at
`/work/dsh-plugin-local-infer`, installed with
`pnpm install --frozen-lockfile`. Every invocation used a bare
positional path under `set -euo pipefail`:

- `pnpm exec vitest run packages/providers/tests/adapters.spec.ts`:
  153 passed, duration 1.23 s; SIGTERM `(run)` 317 ms, `(runStream)`
  314 ms.
- `pnpm exec vitest run packages/service/tests/local-infer.spec.ts`:
  109 passed, duration 1.03 s; SIGTERM test 312 ms.
- SIGTERM-filtered runs twice each: providers 2 passed / 151 skipped
  (run 317 ms, runStream 313 ms; run 320 ms, runStream 315 ms) and
  service 1 passed / 108 skipped (314 ms, then 313 ms).
- `pnpm exec vitest run packages/providers/tests/sudo.spec.ts`: 8 passed.

The CI timeouts are gone under dash: the previously timing-out tests
settle in about 315 ms instead of hitting the 15000 ms bound. The
`parentPid` artifact from TASK-002 did not recur because the copy path
contains `dsh-plugin-local-infer`.

### Discovered pre-existing issues for parent review

1. None new. The only timeout behaviour carried over is that a cap
   timer sends a single group SIGTERM, matching `exec`'s and spawn's
   default timeout behaviour; a child that ignores SIGTERM is not
   escalated to SIGKILL by the cap (the abort path does escalate, the
   cap does not). Flagged for TASK-004/TASK-005 review, not fixed here
   to keep the change scoped to the diagnosed mechanism.

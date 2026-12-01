# TASK-002 Cross-engine adapter parity spec

**Phase 1. Goal:** a spec that pins the *shared* behavior of every engine
adapter through the public surface, so a migration that changes one engine's
shared behavior fails a test instead of shipping a silent drift.

Add `packages/providers/tests/adapter-parity.spec.ts`:
1. Drive each local-capable engine (NInfer, llama.cpp, Infernix, Strata,
   Basalt) through a shared table with a stub `LifecycleHost`: `autoRebuild:
   false` skips the git sync and the pull; `autoRebuild` default runs
   `syncEngineForDeploy` when `engineDirectory` is present; a failed sync
   returns `ok: false` before any spawn.
2. Drive each docker-capable engine (NInfer, llama.cpp, Strata): `autoRebuild:
   false` skips `docker pull`; a failed pull returns before spawn; the spawn is
   tracked (a second `stop` after the handle reports exit does not signal it
   again).
3. `stop` with no tracked child signals `plan.pid` (kill on linux, taskkill on
   a windows plan) and throws with the host detail on failure.
4. `healthCheck` ends early with `state: 'failed'` when the tracked handle
   reports `hasExited()` true; returns ready on 200.
5. `stop` of a docker plan runs `docker stop <containerName>`.

Rules: assert only behavior that is already true at HEAD (TASK-001 baseline).
Any engine whose current behavior differs goes in a clearly named
`describe.skip('<engine> drift: <what>')` block with a comment pointing at the
drift row in `PLAN-adapter-base.md`; that block is un-skipped by the task that
unifies the behavior.

Definition of Done: the new spec is green (plus the documented skips),
`pnpm test` and `pnpm lint` pass, coverage of `packages/providers/src/adapters.ts`
does not drop; commit `test(providers): Pin cross-engine adapter parity behavior`.

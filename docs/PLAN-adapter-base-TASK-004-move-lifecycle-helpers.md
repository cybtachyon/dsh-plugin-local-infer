# TASK-004 Move lifecycle mechanics into core

**Phase 2. Goal:** the run/track/stop/poll mechanics the adapters drive move to
core so `packages/core/src/adapter.ts` can inherit with them.

Steps:
1. Move `auditRun`, `trackChild`, `resolveLaunchArgv`, `stopProcessPlan`,
   `logHealthPoll`, `pollHealth`, `delay`, `HEALTH_POLL_DEFAULT_MS`, and
   `HEALTH_POLL_MAX_ATTEMPTS` from `packages/providers/src/adapters.ts` into a
   new core module `packages/core/src/deploy-steps.ts`. They are node-free (no
   `node:child_process`); `pollHealth` depends only on `delay` and
   `logHealthPoll`.
2. `createNodeLifecycleHost`, `nodeLifecycleHost`, `SudoHook`, and the
   child-process internals stay in `packages/providers/src/adapters.ts` (the
   node implementation belongs to providers).
3. Export the moved names from `packages/core/src/index.ts` and update every
   import site (questionnaire answer 4: no re-export shims).
4. Move the matching tests from `packages/providers/tests/adapters.spec.ts` to
   `packages/core/tests/deploy-steps.spec.ts` unchanged in assertions.
5. Update the `adapters.ts` module doc comment so it describes what is left.

Definition of Done: the moved bodies exist once (core); providers keeps only
the node host; `pnpm build`, `pnpm test`, `pnpm lint` green; commit
`refactor(core): Own the deploy step mechanics in core (TASK-004)`.

# TASK-012 Base process-plan deploy

**Phase 3. Goal:** the local-build deploy sequence (checkout acquisition,
build-log threading, pre-spawn hook, argv resolution, spawn, tracking) exists
once. This task carries the biggest drift unification, so read the drift rows
first.

Target `deployProcessPlan(plan, platform, onProgress, options)` in
`packages/core/src/adapter.ts`, in this order:
1. `const acquired = await this.acquireEngine(plan, platform, onProgress, options)`;
   on `!acquired.ok` return `{ ok: false, detail, logs }`.
2. `const withLogs` wraps every later failure with `acquired.buildLogs`
   (the existing rule).
3. `const hook = await this.beforeSpawn(plan, options)`; a failed hook returns
   through `withLogs`.
4. `const resolvedArgv = resolveLaunchArgv(engineDir, plan.argv)`; when the
   resolved argv differs, stamp `plan.argv = resolvedArgv` before the spawn
   (the launch-record re-link rule every engine must honor).
5. `spawn(resolvedArgv, plan.env ?? {}, engineDir)` through `this.track`,
   return `withLogs({ ok: true, handle })`.

Seams (questionnaire answer 1: the checkout acquirer is a constructor-injected
collaborator, not a per-engine call):
- Core defines `EngineAcquireResult { ok; detail?; buildLogs }` and
  `EngineAcquirer = (host: LifecycleHost, request: { engineId; directory;
  platform?; options?; os?; onProgress? }) => Promise<EngineAcquireResult>`.
  `EngineAdapter`'s constructor takes `(host, acquire?: EngineAcquirer)` and
  stores it; the base calls `this.acquire` only when the engine needs a
  checkout. Each provider adapter declares the default
  `acquire: EngineAcquirer = syncEngineForDeploy` in its own constructor
  signature, so `packages/providers/src/index.ts` can still inject a test or
  alternate acquirer at registration.
- The `autoRebuildEnabled` + `engineDirectory !== undefined` gate lives in the
  base (one home), not in each engine binding.
- `beforeSpawn(plan, options)`: default `{ ok: true }`. NInfer runs its chat
  template rewrite there; Basalt runs its model-artifact stamp there; the
  model download hooks of TASK-014 land there too.

Migrations:
- NInfer: keep `beforeSpawn` (chat template) + `acquireEngine`; delete the
  rest of its `deploy`.
- llama.cpp and Infernix: delete `deploy` bodies. Drift unification (drift
  row 5): they now spawn through `resolveLaunchArgv` and stamp `plan.argv`,
  the rule NInfer and Basalt already follow. Record the behavior change in
  `PLAN-adapter-base.md` and un-skip the matching parity blocks.
- Basalt: keep the config-stamp part as `beforeSpawn`; the config-file write
  moves to the base in TASK-015.
- Strata: keeps a `deploy` override for the binary-install branch (the one
  `STRATA_BINARY_INSTALL` step and the source-build wrapper path join), built
  from the same seams so the shared rules stay inherited.
- Confirm the "engine directory required for a source build" error (Strata's
  current message) survives as a base check when the engine declares
  `requiresEngineDirectory` (default false; Strata's source-build path true).

Definition of Done: five engines' sync/log/argv/spawn rules run from the base;
`resolveLaunchArgv` applies to every process spawn; parity spec fully
un-skipped; `pnpm build`, `pnpm test`, `pnpm lint` green; commit
`refactor(core): Run process deploys from the adapter base (TASK-012)`.
